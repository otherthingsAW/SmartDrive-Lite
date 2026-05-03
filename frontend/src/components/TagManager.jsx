import React, { useState, useEffect } from 'react'
import {
  Table,
  Button,
  Input,
  ColorPicker,
  Modal,
  Form,
  Popconfirm,
  message,
  Space,
  Tag,
  InputNumber,
  Empty
} from 'antd'
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  TagOutlined,
  ReloadOutlined
} from '@ant-design/icons'
import { tagApi } from '../api'

const { TextArea } = Input

function TagManager({ tags, onTagsChange }) {
  const [tagList, setTagList] = useState(tags || [])
  const [createModalVisible, setCreateModalVisible] = useState(false)
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [currentTag, setCurrentTag] = useState(null)
  const [loading, setLoading] = useState(false)
  const [form] = Form.useForm()
  const [editForm] = Form.useForm()

  useEffect(() => {
    setTagList(tags || [])
  }, [tags])

  const loadTags = async () => {
    try {
      setLoading(true)
      const response = await tagApi.getTags()
      setTagList(response.data)
      onTagsChange(response.data)
    } catch (error) {
      message.error('加载标签失败')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (values) => {
    try {
      setLoading(true)
      await tagApi.createTag({
        name: values.name.trim().toLowerCase(),
        color: values.color || '#3498db'
      })
      message.success('标签创建成功')
      setCreateModalVisible(false)
      form.resetFields()
      loadTags()
    } catch (error) {
      const errorMsg = error.response?.data?.error || '创建标签失败'
      message.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleEdit = (record) => {
    setCurrentTag(record)
    editForm.setFieldsValue({
      name: record.name,
      color: record.color || '#3498db'
    })
    setEditModalVisible(true)
  }

  const handleEditSubmit = async (values) => {
    try {
      setLoading(true)
      await tagApi.updateTag(currentTag.id, {
        name: values.name.trim().toLowerCase(),
        color: values.color || '#3498db'
      })
      message.success('标签更新成功')
      setEditModalVisible(false)
      loadTags()
    } catch (error) {
      const errorMsg = error.response?.data?.error || '更新标签失败'
      message.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async (tagId) => {
    try {
      setLoading(true)
      await tagApi.deleteTag(tagId)
      message.success('标签删除成功')
      loadTags()
    } catch (error) {
      const errorMsg = error.response?.data?.error || '删除标签失败'
      message.error(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  const columns = [
    {
      title: '标签名称',
      dataIndex: 'name',
      key: 'name',
      render: (text, record) => (
        <Tag color={record.color}>{text}</Tag>
      )
    },
    {
      title: '颜色',
      dataIndex: 'color',
      key: 'color',
      render: (color) => (
        <Space>
          <div
            style={{
              width: 24,
              height: 24,
              borderRadius: 4,
              backgroundColor: color || '#3498db',
              border: '1px solid #d9d9d9'
            }}
          />
          <span>{color || '#3498db'}</span>
        </Space>
      )
    },
    {
      title: '创建时间',
      dataIndex: 'created_at',
      key: 'created_at',
      render: (date) => {
        if (!date) return '-'
        return new Date(date).toLocaleString('zh-CN')
      }
    },
    {
      title: '操作',
      key: 'action',
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            disabled={loading}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定要删除这个标签吗？"
            description="删除后，关联该标签的文件将失去此标签。"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button
              type="link"
              danger
              icon={<DeleteOutlined />}
              disabled={loading}
            >
              删除
            </Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <div style={{ marginBottom: 16, textAlign: 'right' }}>
        <Space>
          <Button
            icon={<ReloadOutlined />}
            onClick={loadTags}
            loading={loading}
          >
            刷新
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateModalVisible(true)}
            disabled={loading}
          >
            新建标签
          </Button>
        </Space>
      </div>

      {tagList.length === 0 ? (
        <Empty
          description="暂无标签，请创建标签"
          image={Empty.PRESENTED_IMAGE_SIMPLE}
        >
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setCreateModalVisible(true)}
          >
            创建第一个标签
          </Button>
        </Empty>
      ) : (
        <Table
          columns={columns}
          dataSource={tagList}
          rowKey="id"
          loading={loading}
          pagination={{
            defaultPageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 个标签`
          }}
        />
      )}

      <Modal
        title="新建标签"
        open={createModalVisible}
        onCancel={() => {
          setCreateModalVisible(false)
          form.resetFields()
        }}
        footer={null}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleCreate}
          className="tag-form"
          initialValues={{ color: '#3498db' }}
        >
          <Form.Item
            name="name"
            label="标签名称"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 50, message: '标签名称最多 50 个字符' }
            ]}
          >
            <Input placeholder="请输入标签名称" maxLength={50} />
          </Form.Item>

          <Form.Item
            name="color"
            label="标签颜色"
          >
            <ColorPicker
              format="hex"
              showText
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button
                onClick={() => {
                  setCreateModalVisible(false)
                  form.resetFields()
                }}
              >
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                创建
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="编辑标签"
        open={editModalVisible}
        onCancel={() => setEditModalVisible(false)}
        footer={null}
      >
        <Form
          form={editForm}
          layout="vertical"
          onFinish={handleEditSubmit}
          className="tag-form"
        >
          <Form.Item
            name="name"
            label="标签名称"
            rules={[
              { required: true, message: '请输入标签名称' },
              { max: 50, message: '标签名称最多 50 个字符' }
            ]}
          >
            <Input placeholder="请输入标签名称" maxLength={50} />
          </Form.Item>

          <Form.Item
            name="color"
            label="标签颜色"
          >
            <ColorPicker
              format="hex"
              showText
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setEditModalVisible(false)}>
                取消
              </Button>
              <Button type="primary" htmlType="submit" loading={loading}>
                保存
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

export default TagManager
