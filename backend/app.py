import os
import uuid
from datetime import datetime, timedelta
from flask import Flask, request, jsonify, send_file, url_for
from flask_cors import CORS
from werkzeug.utils import secure_filename
from werkzeug.exceptions import BadRequest, NotFound, InternalServerError

from config import Config
from models import db, File, Tag, UserSettings, file_tags

app = Flask(__name__)
app.config.from_object(Config)
db.init_app(app)
CORS(app)

os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
initialized = False


def initialize_app():
    global initialized
    if not initialized:
        with app.app_context():
            db.create_all()
            get_user_settings()
        initialized = True


@app.before_request
def before_request():
    initialize_app()


@app.route('/')
def index():
    return jsonify({
        'name': 'SmartDrive Lite API',
        'version': '1.0.0',
        'description': '轻量级云盘管理控制台后端 API',
        'endpoints': {
            'files': '/api/files',
            'tags': '/api/tags',
            'settings': '/api/settings',
            'storage': '/api/storage'
        },
        'usage': '请访问前端地址 http://localhost:3000 使用完整功能'
    })


@app.route('/favicon.ico')
def favicon():
    return '', 204


def allowed_file(filename):
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in app.config['ALLOWED_EXTENSIONS']


def get_file_type(filename):
    ext = filename.rsplit('.', 1)[1].lower() if '.' in filename else ''
    
    image_extensions = {'jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'}
    document_extensions = {'pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'md'}
    video_extensions = {'mp4', 'avi', 'mov', 'mkv', 'webm'}
    audio_extensions = {'mp3', 'wav', 'flac', 'aac', 'ogg'}
    archive_extensions = {'zip', 'rar', '7z', 'tar', 'gz', 'bz2'}
    code_extensions = {'py', 'js', 'ts', 'java', 'cpp', 'c', 'go', 'rs', 'html', 'css', 'json', 'xml'}
    
    if ext in image_extensions:
        return 'image'
    elif ext in document_extensions:
        return 'document'
    elif ext in video_extensions:
        return 'video'
    elif ext in audio_extensions:
        return 'audio'
    elif ext in archive_extensions:
        return 'archive'
    elif ext in code_extensions:
        return 'code'
    else:
        return 'other'


def get_storage_usage():
    total = db.session.query(db.func.sum(File.file_size)).filter(
        File.is_deleted == False
    ).scalar() or 0
    return total


def get_user_settings():
    settings = UserSettings.query.first()
    if not settings:
        settings = UserSettings()
        db.session.add(settings)
        db.session.commit()
    return settings


@app.route('/api/files', methods=['GET'])
def get_files():
    try:
        page = request.args.get('page', 1, type=int)
        per_page = request.args.get('per_page', 20, type=int)
        tag_ids = request.args.getlist('tag_ids')
        search = request.args.get('search', '')
        cursor = request.args.get('cursor', None)
        
        query = File.query.filter(File.is_deleted == False)
        
        if search:
            query = query.filter(
                db.or_(
                    File.name.ilike(f'%{search}%'),
                    File.original_name.ilike(f'%{search}%'),
                    File.description.ilike(f'%{search}%')
                )
            )
        
        if tag_ids:
            try:
                tag_id_list = [int(tid) for tid in tag_ids]
                query = query.join(File.tags).filter(Tag.id.in_(tag_id_list)).group_by(File.id)
            except ValueError:
                raise BadRequest('Invalid tag_ids format')
        
        if cursor:
            try:
                cursor_date = datetime.fromisoformat(cursor)
                query = query.filter(File.upload_date < cursor_date)
            except ValueError:
                raise BadRequest('Invalid cursor format')
        
        query = query.order_by(File.upload_date.desc())
        
        if cursor:
            files = query.limit(per_page).all()
            has_more = len(files) == per_page
            next_cursor = files[-1].upload_date.isoformat() if has_more else None
            
            return jsonify({
                'files': [f.to_dict() for f in files],
                'next_cursor': next_cursor,
                'has_more': has_more
            })
        else:
            pagination = query.paginate(page=page, per_page=per_page, error_out=False)
            
            return jsonify({
                'files': [f.to_dict() for f in pagination.items],
                'page': pagination.page,
                'per_page': pagination.per_page,
                'total': pagination.total,
                'pages': pagination.pages,
                'has_next': pagination.has_next,
                'has_prev': pagination.has_prev
            })
    except BadRequest as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error getting files: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/files', methods=['POST'])
def upload_file():
    try:
        if 'file' not in request.files:
            raise BadRequest('No file part')
        
        file = request.files['file']
        
        if file.filename == '':
            raise BadRequest('No selected file')
        
        if not allowed_file(file.filename):
            raise BadRequest('File type not allowed')
        
        settings = get_user_settings()
        storage_usage = get_storage_usage()
        
        file.seek(0, os.SEEK_END)
        file_size = file.tell()
        file.seek(0)
        
        quota_bytes = settings.storage_quota_gb * 1024 * 1024 * 1024
        if storage_usage + file_size > quota_bytes:
            raise BadRequest('Storage quota exceeded')
        
        original_name = secure_filename(file.filename)
        unique_filename = f"{uuid.uuid4().hex}_{original_name}"
        file_path = os.path.join(app.config['UPLOAD_FOLDER'], unique_filename)
        file.save(file_path)
        
        new_file = File(
            name=original_name,
            original_name=original_name,
            file_path=file_path,
            file_size=file_size,
            file_type=get_file_type(original_name),
            mime_type=file.content_type or 'application/octet-stream'
        )
        
        tag_names = request.form.getlist('tags')
        for tag_name in tag_names:
            tag_name = tag_name.strip().lower()
            if tag_name:
                tag = Tag.query.filter_by(name=tag_name).first()
                if not tag:
                    tag = Tag(name=tag_name)
                new_file.tags.append(tag)
        
        db.session.add(new_file)
        db.session.commit()
        
        return jsonify({
            'message': 'File uploaded successfully',
            'file': new_file.to_dict()
        }), 201
    except BadRequest as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error uploading file: {str(e)}")
        db.session.rollback()
        if 'file_path' in locals() and os.path.exists(file_path):
            os.remove(file_path)
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/files/<int:file_id>', methods=['GET'])
def get_file(file_id):
    try:
        file = File.query.filter_by(id=file_id, is_deleted=False).first()
        if not file:
            raise NotFound('File not found')
        
        return jsonify(file.to_dict())
    except NotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        app.logger.error(f"Error getting file: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/files/<int:file_id>', methods=['PUT'])
def update_file(file_id):
    try:
        file = File.query.filter_by(id=file_id, is_deleted=False).first()
        if not file:
            raise NotFound('File not found')
        
        data = request.get_json() or {}
        
        if 'name' in data:
            file.name = data['name']
        
        if 'description' in data:
            file.description = data['description']
        
        if 'tags' in data:
            file.tags.clear()
            for tag_name in data['tags']:
                tag_name = tag_name.strip().lower()
                if tag_name:
                    tag = Tag.query.filter_by(name=tag_name).first()
                    if not tag:
                        tag = Tag(name=tag_name)
                    file.tags.append(tag)
        
        db.session.commit()
        
        return jsonify({
            'message': 'File updated successfully',
            'file': file.to_dict()
        })
    except NotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        app.logger.error(f"Error updating file: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/files/<int:file_id>', methods=['DELETE'])
def delete_file(file_id):
    try:
        file = File.query.filter_by(id=file_id, is_deleted=False).first()
        if not file:
            raise NotFound('File not found')
        
        file_path = file.file_path
        
        db.session.delete(file)
        db.session.commit()
        
        if os.path.exists(file_path):
            os.remove(file_path)
        
        return jsonify({'message': 'File deleted successfully'})
    except NotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        app.logger.error(f"Error deleting file: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/tags', methods=['GET'])
def get_tags():
    try:
        tags = Tag.query.order_by(Tag.name).all()
        return jsonify([tag.to_dict() for tag in tags])
    except Exception as e:
        app.logger.error(f"Error getting tags: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/tags', methods=['POST'])
def create_tag():
    try:
        data = request.get_json() or {}
        
        if not data.get('name'):
            raise BadRequest('Tag name is required')
        
        tag_name = data['name'].strip().lower()
        
        existing_tag = Tag.query.filter_by(name=tag_name).first()
        if existing_tag:
            raise BadRequest('Tag already exists')
        
        new_tag = Tag(
            name=tag_name,
            color=data.get('color', '#3498db')
        )
        
        db.session.add(new_tag)
        db.session.commit()
        
        return jsonify({
            'message': 'Tag created successfully',
            'tag': new_tag.to_dict()
        }), 201
    except BadRequest as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error creating tag: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/tags/<int:tag_id>', methods=['PUT'])
def update_tag(tag_id):
    try:
        tag = Tag.query.get(tag_id)
        if not tag:
            raise NotFound('Tag not found')
        
        data = request.get_json() or {}
        
        if 'name' in data:
            tag_name = data['name'].strip().lower()
            existing_tag = Tag.query.filter(
                Tag.name == tag_name,
                Tag.id != tag_id
            ).first()
            if existing_tag:
                raise BadRequest('Tag name already exists')
            tag.name = tag_name
        
        if 'color' in data:
            tag.color = data['color']
        
        db.session.commit()
        
        return jsonify({
            'message': 'Tag updated successfully',
            'tag': tag.to_dict()
        })
    except NotFound as e:
        return jsonify({'error': str(e)}), 404
    except BadRequest as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error updating tag: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/tags/<int:tag_id>', methods=['DELETE'])
def delete_tag(tag_id):
    try:
        tag = Tag.query.get(tag_id)
        if not tag:
            raise NotFound('Tag not found')
        
        db.session.delete(tag)
        db.session.commit()
        
        return jsonify({'message': 'Tag deleted successfully'})
    except NotFound as e:
        return jsonify({'error': str(e)}), 404
    except Exception as e:
        app.logger.error(f"Error deleting tag: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/settings', methods=['GET'])
def get_settings():
    try:
        settings = get_user_settings()
        storage_usage = get_storage_usage()
        
        return jsonify({
            'settings': settings.to_dict(),
            'storage_usage_bytes': storage_usage,
            'storage_usage_gb': storage_usage / (1024 * 1024 * 1024)
        })
    except Exception as e:
        app.logger.error(f"Error getting settings: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/settings', methods=['PUT'])
def update_settings():
    try:
        settings = get_user_settings()
        data = request.get_json() or {}
        
        if 'storage_quota_gb' in data:
            quota = data['storage_quota_gb']
            if quota <= 0:
                raise BadRequest('Storage quota must be greater than 0')
            settings.storage_quota_gb = quota
        
        if 'auto_cleanup_days' in data:
            days = data['auto_cleanup_days']
            if days is not None and days <= 0:
                raise BadRequest('Auto cleanup days must be greater than 0 or null')
            settings.auto_cleanup_days = days
        
        if 'auto_cleanup_enabled' in data:
            settings.auto_cleanup_enabled = bool(data['auto_cleanup_enabled'])
        
        db.session.commit()
        
        return jsonify({
            'message': 'Settings updated successfully',
            'settings': settings.to_dict()
        })
    except BadRequest as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        app.logger.error(f"Error updating settings: {str(e)}")
        db.session.rollback()
        return jsonify({'error': 'Internal server error'}), 500


@app.route('/api/storage', methods=['GET'])
def get_storage_info():
    try:
        settings = get_user_settings()
        storage_usage = get_storage_usage()
        quota_bytes = settings.storage_quota_gb * 1024 * 1024 * 1024
        
        file_count = File.query.filter_by(is_deleted=False).count()
        
        return jsonify({
            'used_bytes': storage_usage,
            'used_gb': storage_usage / (1024 * 1024 * 1024),
            'quota_bytes': quota_bytes,
            'quota_gb': settings.storage_quota_gb,
            'available_bytes': max(0, quota_bytes - storage_usage),
            'available_gb': max(0, settings.storage_quota_gb - storage_usage / (1024 * 1024 * 1024)),
            'file_count': file_count,
            'auto_cleanup_enabled': settings.auto_cleanup_enabled,
            'auto_cleanup_days': settings.auto_cleanup_days
        })
    except Exception as e:
        app.logger.error(f"Error getting storage info: {str(e)}")
        return jsonify({'error': 'Internal server error'}), 500


def run_auto_cleanup():
    try:
        settings = get_user_settings()
        if not settings.auto_cleanup_enabled or not settings.auto_cleanup_days:
            return
        
        cutoff_date = datetime.utcnow() - timedelta(days=settings.auto_cleanup_days)
        files_to_delete = File.query.filter(
            File.upload_date < cutoff_date,
            File.is_deleted == False
        ).all()
        
        deleted_count = 0
        for file in files_to_delete:
            file_path = file.file_path
            db.session.delete(file)
            
            if os.path.exists(file_path):
                os.remove(file_path)
            
            deleted_count += 1
        
        db.session.commit()
        app.logger.info(f"Auto cleanup completed. Deleted {deleted_count} files.")
    except Exception as e:
        app.logger.error(f"Error during auto cleanup: {str(e)}")
        db.session.rollback()


if __name__ == '__main__':
    initialize_app()
    app.run(debug=True, port=5000)
