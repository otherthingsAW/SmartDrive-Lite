import React, { useState, useEffect, useCallback } from 'react'
import {
  Card,
  Tag,
  Button,
  Input,
  Select,
  Dropdown,
  Menu,
  Modal,
  Form,
  message,
  Popconfirm,
  Empty,
  Spin,
  Pagination,
  Space,
  Tooltip,
  Typography,
  Upload
} from 'antd'
import {
  FileOutlined,
  FileImageOutlined,
  FileTextOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FilePptOutlined,
  FileZipOutlined,
  VideoCameraOutlined,
  AudioOutlined,
  CodeOutlined,
  MoreOutlined,
  EditOutlined,
  DeleteOutlined,
  TagOutlined,
  SearchOutlined,
  ReloadOutlined,
  PictureOutlined
} from '@ant-design/icons'
import { fileApi, tagApi } from '../api'
import moment from 'moment'

const { Text } = Typography
const { Option } = Select

const getFileIcon = (fileType) => {
  const iconMap = {
    image: <FileImageOutlined style={{ color: '#ff6b6b' }} />,
    document: <FileTextOutlined style={{ color: '#4ecdc4' }} />,
    video: <VideoCameraOutlined style={{ color: '#ff8a5b' }} />,
    audio: <AudioOutlined style={{ color: '#c44dff' }} />,
    archive: <FileZipOutlined style={{ color: '#ffca3a' }} />,
    code: <CodeOutlined style={{ color: '#1982c4' }} />,
    pdf: <FilePdfOutlined style={{ color: '#e74c3c' }} />,
    word: <FileWordOutlined style={{ color: '#2980b9' }} />,
    excel: <FileExcelOutlined style={{ color: '#27ae60' }} />,
    ppt: <FilePptOutlined style={{ color: '#e67e22' }} />
  }
  return iconMap[fileType] || <FileOutlined style={{ color: '#95a5a6' }} />
}

const getFileTypeColor = (fileType) => {
  const colorMap = {
    image: 'magenta',
    document: 'cyan',
    video: 'orange',
    audio: 'purple',
    archive: 'gold',
    code: 'blue'
  }
  return colorMap[fileType] || 'default'
}

function FileList({ tags, refreshTrigger, onRefresh }) {
  const [loading, setLoading] = useState(false)
  const [files, setFiles] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [perPage] = useState(12)
  const [searchText, setSearchText] = useState('')
  const [selectedTags, setSelectedTags] = useState([])
  const [useCursor, setUseCursor] = useState(false)
  const [nextCursor, setNextCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [currentFile, setCurrentFile] = useState(null)
  const [form] = Form.useForm()

  const loadFiles = useCallback(async () => {
    try {
      setLoading(true)
      const params = {
        search: searchText,
        per_page: perPage
      }

      if (selectedTags.length > 0) {
        params.tag_ids = selectedTags
      }

      if (useCursor && nextCursor) {
        params.cursor = nextCursor
      } else {
        params.page = page
      }

      const response = await fileApi.getFiles(params)
      const data = response.data

      if (useCursor) {
        if (nextCursor) {
          setFiles(prev => [...prev, ...data.files])
        } else {
          setFiles(data.files)
        }
        setNextCursor(data.next_cursor)
        setHasMore(data.has_more)
        setTotal(prev => prev + data.files.length)
      } else {
        setFiles(data.files)
        setTotal(data.total)
        setHasMore(data.has_next)
      }
    } catch (error) {
      message.error('加载文件列表失败')
    } finally {
      setLoading(false)
    }
  }, [searchText, selectedTags, page, perPage, useCursor, nextCursor])

  useEffect(() => {
    loadFiles()
  }, [refreshTrigger, searchText, selectedTags, page, useCursor])

  const handleSearch = (value) => {
    setSearchText(value)
    setPage(1)
    setNextCursor(null)
    setFiles([])
    setTotal(0)
  }

  const handleTagChange = (value) => {
    setSelectedTags(value)
    setPage(1)
    setNextCursor(null)
    setFiles([])
    setTotal(0)
  }

  const handlePageChange = (newPage) => {
    setPage(newPage)
  }

  const handleLoadMore = () => {
    if (hasMore) {
      loadFiles()
    }
  }

  const handleEdit = (file) => {
    setCurrentFile(file)
    form.setFieldsValue({
      name: file.name,
      description: file.description || '',
      tags: file.tags ? file.tags.map(t => t.name) : []
    })
    setEditModalVisible(true)
  }

  const handleDelete = async (fileId) => {
    try {
      await fileApi.deleteFile(fileId)
      message.success('文件删除成功')
      onRefresh()
    } catch (error) {
      message.error('文件删除失败')
    }
  }

  const handleEditSubmit = async (values) => {
    try {
      await fileApi.updateFile(currentFile.id, {
        name: values.name,
        description: values.description,
        tags: values.tags
      })
      message.success('文件更新成功')
      setEditModalVisible(false)
      onRefresh()
    } catch (error) {
      message.error('文件更新失败')
    }
  }

  const getMenu = (file) => (
    <Menu>
      <Menu.Item
        key="edit"
        icon={<EditOutlined />}
        onClick={() => handleEdit(file)}
      >
        编辑
      </Menu.Item>
      <Menu.Divider />
      <Popconfirm
        title="确定要删除这个文件吗？"
        onConfirm={() => handleDelete(file.id)}
        okText="确定"
        cancelText="取消"
      >
        <Menu.Item
          key="delete"
          icon={<DeleteOutlined />}
          danger
        >
          删除
        </Menu.Item>
      </Popconfirm>
    </Menu>
  )

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  return (
    <div>
      <div className="search-bar" style={{ marginBottom: 24 }}>
        <Space.Compact style={{ width: '100%' }}>
          <Input
            placeholder="搜索文件名或描述..."
            prefix={<SearchOutlined />}
            value={searchText}
            onChange={(e) => handleSearch(e.target.value)}
            style={{ width: '60%' }}
            allowClear
          />
          <Select
            mode="multiple"
            placeholder="按标签筛选"
            value={selectedTags}
            onChange={handleTagChange}
            style={{ width: '30%' }}
            maxTagCount={3}
          >
            {tags.map(tag => (
              <Option key={tag.id} value={tag.id}>
                <Tag color={tag.color}>{tag.name}</Tag>
              </Option>
            ))}
          </Select>
          <Select
            value={useCursor ? 'cursor' : 'page'}
            onChange={(v) => {
              setUseCursor(v === 'cursor')
              setPage(1)
              setNextCursor(null)
              setFiles([])
              setTotal(0)
            }}
            style={{ width: '10%' }}
          >
            <Option value="page">分页</Option>
            <Option value="cursor">游标</Option>
          </Select>
        </Space.Compact>
      </div>

      {loading && files.length === 0 ? (
        <div className="loading-center">
          <Spin size="large" />
        </div>
      ) : files.length === 0 ? (
        <div className="empty-state">
          <Empty
            description={
              searchText || selectedTags.length > 0
                ? '没有找到符合条件的文件'
                : '暂无文件，请上传文件'
            }
          >
            {!searchText && selectedTags.length === 0 && (
              <Button type="primary" icon={<Upload />}>
                上传文件
              </Button>
            )}
          </Empty>
        </div>
      ) : (
        <>
          <div className="file-grid">
            {files.map(file => (
              <Card
                key={file.id}
                className="file-card"
                hoverable
                actions={[
                  <Tooltip title="编辑">
                    <EditOutlined key="edit" onClick={() => handleEdit(file)} />
                  </Tooltip>,
                  <Dropdown overlay={getMenu(file)} trigger={['click']}>
                    <MoreOutlined key="more" />
                  </Dropdown>
                ]}
              >
                <div className="file-icon" style={{ fontSize: 48, textAlign: 'center', padding: '20px 0' }}>
                  {file.file_type === 'image' ? (
                    <PictureOutlined style={{ fontSize: 48, color: '#ff6b6b' }} />
                  ) : (
                    getFileIcon(file.file_type)
                  )}
                </div>
                <div className="file-info">
                  <div className="file-name">
                    <Text ellipsis title={file.name}>
                      {file.name}
                    </Text>
                  </div>
                  <div className="file-meta">
                    <Space direction="vertical" size={0} style={{ width: '100%' }}>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {formatFileSize(file.file_size)}
                      </Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {moment(file.upload_date).format('YYYY-MM-DD HH:mm')}
                      </Text>
                      <Tag color={getFileTypeColor(file.file_type)}>
                        {file.file_type || 'other'}
                      </Tag>
                    </Space>
                  </div>
                  {file.tags && file.tags.length > 0 && (
                    <div className="file-tags" style={{ marginTop: 8 }}>
                      {file.tags.slice(0, 3).map(tag => (
                        <Tag
                          key={tag.id}
                          color={tag.color}
                          style={{ fontSize: 11, margin: 1 }}
                        >
                          {tag.name}
                        </Tag>
                      ))}
                      {file.tags.length > 3 && (
                        <Tag style={{ fontSize: 11, margin: 1 }}>
                          +{file.tags.length - 3}
                        </Tag>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>

          {!useCursor ? (
            <div className="pagination" style={{ marginTop: 24, textAlign: 'center' }}>
              <Pagination
                current={page}
                pageSize={perPage}
                total={total}
                onChange={handlePageChange}
                showSizeChanger={false}
                showQuickJumper
                showTotal={(total) => `共 ${total} 个文件`}
              />
            </div>
          ) : (
            hasMore && (
              <div className="load-more" style={{ marginTop: 24, textAlign: 'center' }}>
                <Button
                  type="primary"
                  onClick={handleLoadMore}
                  loading={loading}
                  size="large"
                >
                  加载更多
                </Button>
              </div>
            )
          )}
        </>
      )}

      <Modal
        title="编辑文件信息"
        open={editModalVisible}
        onCancel={() => setEditModalVisible(false)}
        footer={null}
        className="file-detail-modal"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleEditSubmit}
        >
          <Form.Item
            name="name"
            label="文件名"
            rules={[{ required: true, message: '请输入文件名' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="description"
            label="描述"
          >
            <Input.TextArea rows={3} />
          </Form.Item>

          <Form.Item
            name="tags"
            label="标签"
          >
            <Select
              mode="tags"
              style={{ width: '100%' }}
              placeholder="输入标签名称"
            >
              {tags.map(tag => (
                <Option key={tag.id} value={tag.name}>
                  <Tag color={tag.color}>{tag.name}</Tag>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setEditModalVisible(false)}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                保存
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default FileList
