from datetime import datetime
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

file_tags = db.Table(
    'file_tags',
    db.Column('file_id', db.Integer, db.ForeignKey('files.id'), primary_key=True),
    db.Column('tag_id', db.Integer, db.ForeignKey('tags.id'), primary_key=True)
)


class File(db.Model):
    __tablename__ = 'files'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(255), nullable=False)
    original_name = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(512), nullable=False)
    file_size = db.Column(db.BigInteger, nullable=False, default=0)
    file_type = db.Column(db.String(100))
    mime_type = db.Column(db.String(255))
    description = db.Column(db.Text)
    upload_date = db.Column(db.DateTime, default=datetime.utcnow)
    last_modified = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    expiration_date = db.Column(db.DateTime, nullable=True)
    is_deleted = db.Column(db.Boolean, default=False)
    
    tags = db.relationship(
        'Tag',
        secondary=file_tags,
        backref=db.backref('files', lazy='dynamic')
    )

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'original_name': self.original_name,
            'file_size': self.file_size,
            'file_type': self.file_type,
            'mime_type': self.mime_type,
            'description': self.description,
            'upload_date': self.upload_date.isoformat() if self.upload_date else None,
            'last_modified': self.last_modified.isoformat() if self.last_modified else None,
            'expiration_date': self.expiration_date.isoformat() if self.expiration_date else None,
            'tags': [tag.to_dict() for tag in self.tags]
        }


class Tag(db.Model):
    __tablename__ = 'tags'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False)
    color = db.Column(db.String(20), default='#3498db')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'color': self.color,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }


class UserSettings(db.Model):
    __tablename__ = 'user_settings'

    id = db.Column(db.Integer, primary_key=True)
    storage_quota_gb = db.Column(db.Float, default=10.0)
    auto_cleanup_days = db.Column(db.Integer, nullable=True)
    auto_cleanup_enabled = db.Column(db.Boolean, default=False)
    last_updated = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'storage_quota_gb': self.storage_quota_gb,
            'auto_cleanup_days': self.auto_cleanup_days,
            'auto_cleanup_enabled': self.auto_cleanup_enabled,
            'last_updated': self.last_updated.isoformat() if self.last_updated else None
        }
