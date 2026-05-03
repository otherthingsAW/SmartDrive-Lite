import os
import tempfile
import pytest
import io
import json
from datetime import datetime, timedelta

import sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app import app as flask_app
from models import db, File, Tag, UserSettings, file_tags
from config import TestConfig


@pytest.fixture
def app():
    flask_app.config.from_object(TestConfig)
    
    with flask_app.app_context():
        db.create_all()
        
        settings = UserSettings()
        db.session.add(settings)
        db.session.commit()
        
        yield flask_app
        
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def runner(app):
    return app.test_cli_runner()


class TestTags:
    def test_create_tag(self, client):
        response = client.post(
            '/api/tags',
            json={'name': 'test-tag', 'color': '#ff0000'}
        )
        
        assert response.status_code == 201
        data = json.loads(response.data)
        assert data['message'] == 'Tag created successfully'
        assert data['tag']['name'] == 'test-tag'
        assert data['tag']['color'] == '#ff0000'

    def test_create_duplicate_tag(self, client):
        client.post('/api/tags', json={'name': 'test-tag'})
        
        response = client.post('/api/tags', json={'name': 'Test-Tag'})
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert 'error' in data

    def test_get_tags(self, client):
        client.post('/api/tags', json={'name': 'tag1'})
        client.post('/api/tags', json={'name': 'tag2'})
        
        response = client.get('/api/tags')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert len(data) == 2

    def test_update_tag(self, client):
        create_response = client.post('/api/tags', json={'name': 'old-tag'})
        tag_id = json.loads(create_response.data)['tag']['id']
        
        response = client.put(
            f'/api/tags/{tag_id}',
            json={'name': 'new-tag', 'color': '#00ff00'}
        )
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['tag']['name'] == 'new-tag'
        assert data['tag']['color'] == '#00ff00'

    def test_delete_tag(self, client):
        create_response = client.post('/api/tags', json={'name': 'delete-me'})
        tag_id = json.loads(create_response.data)['tag']['id']
        
        response = client.delete(f'/api/tags/{tag_id}')
        
        assert response.status_code == 200
        
        get_response = client.get('/api/tags')
        data = json.loads(get_response.data)
        assert len(data) == 0


class TestFiles:
    def test_upload_file(self, client, app):
        data = {
            'file': (io.BytesIO(b"test file content"), 'test.txt'),
            'tags': ['important', 'document']
        }
        
        response = client.post(
            '/api/files',
            data=data,
            content_type='multipart/form-data'
        )
        
        assert response.status_code == 201
        result = json.loads(response.data)
        assert result['message'] == 'File uploaded successfully'
        assert result['file']['name'] == 'test.txt'
        assert len(result['file']['tags']) == 2

    def test_get_files_pagination(self, client, app):
        for i in range(15):
            data = {
                'file': (io.BytesIO(f"content {i}".encode()), f'file_{i}.txt')
            }
            client.post('/api/files', data=data, content_type='multipart/form-data')
        
        response = client.get('/api/files?page=1&per_page=10')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert len(data['files']) == 10
        assert data['total'] == 15
        assert data['has_next'] == True
        
        response2 = client.get('/api/files?page=2&per_page=10')
        data2 = json.loads(response2.data)
        assert len(data2['files']) == 5
        assert data2['has_next'] == False

    def test_get_files_cursor(self, client, app):
        for i in range(5):
            data = {
                'file': (io.BytesIO(f"content {i}".encode()), f'file_{i}.txt')
            }
            client.post('/api/files', data=data, content_type='multipart/form-data')
        
        response = client.get('/api/files?per_page=2')
        data = json.loads(response.data)
        
        assert len(data['files']) == 2
        assert 'next_cursor' in data
        assert data['has_more'] == True
        
        if data['next_cursor']:
            response2 = client.get(f'/api/files?cursor={data["next_cursor"]}&per_page=2')
            data2 = json.loads(response2.data)
            assert len(data2['files']) >= 1

    def test_get_files_by_tags(self, client, app):
        tag1 = json.loads(client.post('/api/tags', json={'name': 'tag1'}).data)['tag']
        tag2 = json.loads(client.post('/api/tags', json={'name': 'tag2'}).data)['tag']
        
        data1 = {
            'file': (io.BytesIO(b"content1"), 'file1.txt'),
            'tags': ['tag1']
        }
        client.post('/api/files', data=data1, content_type='multipart/form-data')
        
        data2 = {
            'file': (io.BytesIO(b"content2"), 'file2.txt'),
            'tags': ['tag1', 'tag2']
        }
        client.post('/api/files', data=data2, content_type='multipart/form-data')
        
        response = client.get(f'/api/files?tag_ids={tag1["id"]}')
        data = json.loads(response.data)
        
        assert len(data['files']) == 2
        
        response2 = client.get(f'/api/files?tag_ids={tag2["id"]}')
        data2 = json.loads(response2.data)
        
        assert len(data2['files']) == 1

    def test_update_file(self, client, app):
        upload_data = {
            'file': (io.BytesIO(b"test content"), 'original.txt')
        }
        upload_response = client.post(
            '/api/files', data=upload_data, content_type='multipart/form-data'
        )
        file_id = json.loads(upload_response.data)['file']['id']
        
        update_data = {
            'name': 'renamed.txt',
            'description': 'Updated description',
            'tags': ['updated-tag']
        }
        
        response = client.put(
            f'/api/files/{file_id}',
            json=update_data,
            content_type='application/json'
        )
        
        assert response.status_code == 200
        result = json.loads(response.data)
        assert result['file']['name'] == 'renamed.txt'
        assert result['file']['description'] == 'Updated description'
        assert len(result['file']['tags']) == 1

    def test_delete_file(self, client, app):
        upload_data = {
            'file': (io.BytesIO(b"delete me"), 'to_delete.txt')
        }
        upload_response = client.post(
            '/api/files', data=upload_data, content_type='multipart/form-data'
        )
        file_id = json.loads(upload_response.data)['file']['id']
        
        response = client.delete(f'/api/files/{file_id}')
        
        assert response.status_code == 200
        
        get_response = client.get(f'/api/files/{file_id}')
        assert get_response.status_code == 404


class TestSettings:
    def test_get_settings(self, client):
        response = client.get('/api/settings')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert 'settings' in data
        assert 'storage_usage_bytes' in data
        assert data['settings']['storage_quota_gb'] == 10.0

    def test_update_settings(self, client):
        update_data = {
            'storage_quota_gb': 50.0,
            'auto_cleanup_enabled': True,
            'auto_cleanup_days': 60
        }
        
        response = client.put(
            '/api/settings',
            json=update_data,
            content_type='application/json'
        )
        
        assert response.status_code == 200
        result = json.loads(response.data)
        assert result['settings']['storage_quota_gb'] == 50.0
        assert result['settings']['auto_cleanup_enabled'] == True
        assert result['settings']['auto_cleanup_days'] == 60

    def test_get_storage_info(self, client, app):
        upload_data = {
            'file': (io.BytesIO(b"test content"), 'test.txt')
        }
        client.post('/api/files', data=upload_data, content_type='multipart/form-data')
        
        response = client.get('/api/storage')
        
        assert response.status_code == 200
        data = json.loads(response.data)
        assert data['used_bytes'] > 0
        assert data['file_count'] == 1
        assert data['available_bytes'] > 0


class TestEdgeCases:
    def test_upload_large_file_exceeds_quota(self, client, app):
        client.put(
            '/api/settings',
            json={'storage_quota_gb': 0.000001},
            content_type='application/json'
        )
        
        large_content = b"x" * 2000
        upload_data = {
            'file': (io.BytesIO(large_content), 'large.txt')
        }
        
        response = client.post(
            '/api/files', data=upload_data, content_type='multipart/form-data'
        )
        
        assert response.status_code == 400
        data = json.loads(response.data)
        assert 'quota' in data['error'].lower()

    def test_upload_invalid_file_type(self, client):
        upload_data = {
            'file': (io.BytesIO(b"invalid content"), 'test.invalidextension')
        }
        
        response = client.post(
            '/api/files', data=upload_data, content_type='multipart/form-data'
        )
        
        assert response.status_code == 400

    def test_search_files(self, client, app):
        files_data = [
            (b"content1", "important_document.txt"),
            (b"content2", "photo.jpg"),
            (b"content3", "document_archive.zip")
        ]
        
        for content, filename in files_data:
            upload_data = {'file': (io.BytesIO(content), filename)}
            client.post('/api/files', data=upload_data, content_type='multipart/form-data')
        
        response = client.get('/api/files?search=document')
        data = json.loads(response.data)
        
        assert len(data['files']) == 2
        
        response2 = client.get('/api/files?search=photo')
        data2 = json.loads(response2.data)
        
        assert len(data2['files']) == 1

    def test_tag_color_update(self, client):
        create_response = client.post(
            '/api/tags',
            json={'name': 'color-test', 'color': '#ff0000'}
        )
        tag_id = json.loads(create_response.data)['tag']['id']
        
        update_response = client.put(
            f'/api/tags/{tag_id}',
            json={'color': '#0000ff'}
        )
        
        assert update_response.status_code == 200
        updated_tag = json.loads(update_response.data)['tag']
        assert updated_tag['color'] == '#0000ff'
        assert updated_tag['name'] == 'color-test'

    def test_file_tags_many_to_many(self, client, app):
        client.post('/api/tags', json={'name': 'work'})
        client.post('/api/tags', json={'name': 'personal'})
        client.post('/api/tags', json={'name': 'important'})
        
        upload_data1 = {
            'file': (io.BytesIO(b"work content"), 'work_file.txt'),
            'tags': ['work', 'important']
        }
        client.post('/api/files', data=upload_data1, content_type='multipart/form-data')
        
        upload_data2 = {
            'file': (io.BytesIO(b"personal content"), 'personal_file.txt'),
            'tags': ['personal', 'important']
        }
        client.post('/api/files', data=upload_data2, content_type='multipart/form-data')
        
        important_response = client.get('/api/tags')
        tags = json.loads(important_response.data)
        important_tag = next(t for t in tags if t['name'] == 'important')
        
        files_response = client.get(f'/api/files?tag_ids={important_tag["id"]}')
        files = json.loads(files_response.data)['files']
        
        assert len(files) == 2


class TestNotFoundCases:
    def test_get_nonexistent_file(self, client):
        response = client.get('/api/files/999999')
        assert response.status_code == 404
        data = json.loads(response.data)
        assert 'not found' in data['error'].lower()

    def test_update_nonexistent_file(self, client):
        response = client.put(
            '/api/files/999999',
            json={'name': 'test.txt'},
            content_type='application/json'
        )
        assert response.status_code == 404

    def test_delete_nonexistent_file(self, client):
        response = client.delete('/api/files/999999')
        assert response.status_code == 404

    def test_update_nonexistent_tag(self, client):
        response = client.put(
            '/api/tags/999999',
            json={'name': 'test'},
            content_type='application/json'
        )
        assert response.status_code == 404

    def test_delete_nonexistent_tag(self, client):
        response = client.delete('/api/tags/999999')
        assert response.status_code == 404


class TestValidation:
    def test_invalid_storage_quota(self, client):
        response = client.put(
            '/api/settings',
            json={'storage_quota_gb': -5},
            content_type='application/json'
        )
        assert response.status_code == 400

    def test_invalid_auto_cleanup_days(self, client):
        response = client.put(
            '/api/settings',
            json={
                'auto_cleanup_enabled': True,
                'auto_cleanup_days': -10
            },
            content_type='application/json'
        )
        assert response.status_code == 400

    def test_missing_tag_name(self, client):
        response = client.post(
            '/api/tags',
            json={'color': '#ff0000'},
            content_type='application/json'
        )
        assert response.status_code == 400

    def test_empty_file_upload(self, client):
        data = {'file': (io.BytesIO(b''), '')}
        response = client.post(
            '/api/files', data=data, content_type='multipart/form-data'
        )
        assert response.status_code == 400

    def test_no_file_part(self, client):
        response = client.post('/api/files', data={})
        assert response.status_code == 400
