import React, { useState } from 'react'
import {
  Upload,
  Button,
  Form,
  Input,
  Select,
  Tag,
  Progress,
  message,
  Space,
  Card,
  List,
  Typography
} from 'antd'
import {
  UploadOutlined,
  InboxOutlined,
  CloseOutlined,
  DeleteOutlined,
  FileOutlined,
  TagOutlined
} from '@ant-design/icons'
import { fileApi } from '../api'

const { Dragger } = Upload
const { Text } = Typography
const { Option } = Select

function FileUpload({ tags, onSuccess, onClose }) {
  const [form] = Form.useForm()
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [fileList, setFileList] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [selectedTags, setSelectedTags] = useState([])
  const [newTag, setNewTag] = useState('')

  const handleFileChange = (info) => {
    const { file, fileList: newFileList } = info
    
    if (file.status === 'removed') {
      setFileList([])
      setSelectedFile(null)
      return
    }

    if (file.status === 'done' || file.status === 'error') {
      return
    }

    const limit = 500 * 1024 * 1024
    if (file.size > limit) {
      message.error('文件大小不能超过 500MB')
      return
    }

    setFileList([file])
    setSelectedFile(file.originFileObj || file)
  }

  const handleTagChange = (value) => {
    setSelectedTags(value)
  }

  const handleAddNewTag = () => {
    if (newTag && !selectedTags.includes(newTag)) {
      setSelectedTags([...selectedTags, newTag])
      setNewTag('')
    }
  }

  const handleRemoveTag = (tagToRemove) => {
    setSelectedTags(selectedTags.filter(tag => tag !== tagToRemove))
  }

  const handleUpload = async (values) => {
    if (!selectedFile) {
      message.error('请选择要上传的文件')
      return
    }

    try {
      setUploading(true)
      setUploadProgress(0)

      const formData = new FormData()
      formData.append('file', selectedFile)
      
      selectedTags.forEach(tag => {
        formData.append('tags', tag)
      })

      await fileApi.uploadFile(formData, (progressEvent) => {
        const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total)
        setUploadProgress(percent)
      })

      message.success('文件上传成功')
      onSuccess()
    } catch (error) {
      console.error('Upload error:', error)
      const errorMsg = error.response?.data?.error || '文件上传失败'
      message.error(errorMsg)
    } finally {
      setUploading(false)
    }
  }

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div>
      <Form
        form={form}
        layout="vertical"
        onFinish={handleUpload}
        initialValues={{ tags: [] }}
      >
        <Form.Item
          name="file"
          label="选择文件"
          rules={[{ required: true, message: '请选择要上传的文件' }]}
        >
          <Dragger
            fileList={fileList}
            onChange={handleFileChange}
            beforeUpload={() => false}
            maxCount={1}
            disabled={uploading}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">点击或拖拽文件到此处上传</p>
            <p className="ant-upload-hint">
              支持各种常见文件格式，单个文件大小不超过 500MB
            </p>
          </Dragger>
        </Form.Item>

        {selectedFile && (
          <Card
            size="small"
            style={{ marginBottom: 16 }}
            title={
              <Space>
                <FileOutlined />
                <Text>{selectedFile.name}</Text>
              </Space>
            }
            extra={
              <Button
                type="text"
                icon={<CloseOutlined />}
                onClick={() => {
                  setFileList([])
                  setSelectedFile(null)
                }}
                disabled={uploading}
              />
            }
          >
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <Text type="secondary">
                大小: {formatFileSize(selectedFile.size)}
              </Text>
              <Text type="secondary">
                类型: {selectedFile.type || '未知'}
              </Text>
            </Space>
          </Card>
        )}

        <Form.Item
          label="添加标签"
          extra="可以从已有标签中选择，也可以创建新标签"
        >
          <Select
            mode="multiple"
            placeholder="选择或输入标签"
            value={selectedTags}
            onChange={handleTagChange}
            style={{ width: '100%' }}
            disabled={uploading}
          >
            {tags.map(tag => (
              <Option key={tag.id} value={tag.name}>
                <Tag color={tag.color}>{tag.name}</Tag>
              </Option>
            ))}
          </Select>
          
          {selectedTags.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>已选择的标签：</Text>
              <div style={{ marginTop: 4 }}>
                <Space wrap size={[4, 4]}>
                  {selectedTags.map(tag => {
                    const existingTag = tags.find(t => t.name === tag)
                    return (
                      <Tag
                        key={tag}
                        color={existingTag?.color || 'blue'}
                        closable
                        onClose={(e) => {
                          e.preventDefault()
                          handleRemoveTag(tag)
                        }}
                      >
                        {tag}
                      </Tag>
                    )
                  })}
                </Space>
              </div>
            </div>
          )}
        </Form.Item>

        {uploading && (
          <div className="upload-progress" style={{ marginBottom: 16 }}>
            <Text>上传进度: {uploadProgress}%</Text>
            <Progress
              percent={uploadProgress}
              status={uploadProgress < 100 ? 'active' : 'success'}
            />
          </div>
        )}

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Space>
            <Button onClick={onClose} disabled={uploading}>
              取消
            </Button>
            <Button
              type="primary"
              htmlType="submit"
              loading={uploading}
              icon={<UploadOutlined />}
              disabled={!selectedFile}
            >
              {uploading ? '上传中...' : '上传文件'}
            </Button>
          </Space>
        </Form.Item>
      </Form>
    </div>
  )
}

export default FileUpload
