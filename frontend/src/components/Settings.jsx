import React, { useState, useEffect } from 'react'
import {
  Form,
  InputNumber,
  Switch,
  Button,
  Card,
  message,
  Divider,
  Space,
  Alert,
  Typography
} from 'antd'
import {
  SaveOutlined,
  HddOutlined,
  ClockCircleOutlined,
  DeleteOutlined
} from '@ant-design/icons'
import { settingsApi } from '../api'

const { Text } = Typography

function Settings({ onSuccess }) {
  const [form] = Form.useForm()
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      setLoading(true)
      const response = await settingsApi.getSettings()
      const { settings } = response.data
      
      form.setFieldsValue({
        storage_quota_gb: settings.storage_quota_gb,
        auto_cleanup_enabled: settings.auto_cleanup_enabled,
        auto_cleanup_days: settings.auto_cleanup_days
      })
    } catch (error) {
      message.error('加载设置失败')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (values) => {
    try {
      setSaving(true)
      
      const submitData = {
        storage_quota_gb: values.storage_quota_gb,
        auto_cleanup_enabled: values.auto_cleanup_enabled,
        auto_cleanup_days: values.auto_cleanup_enabled ? values.auto_cleanup_days : null
      }

      await settingsApi.updateSettings(submitData)
      message.success('设置保存成功')
      onSuccess()
    } catch (error) {
      const errorMsg = error.response?.data?.error || '保存设置失败'
      message.error(errorMsg)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <Alert
        message="系统设置"
        description="配置存储空间配额和文件自动清理规则。修改后将立即生效。"
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
      />

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="settings-form"
        initialValues={{
          storage_quota_gb: 10,
          auto_cleanup_enabled: false,
          auto_cleanup_days: 30
        }}
      >
        <Card
          size="small"
          title={
            <Space>
              <HddOutlined />
              存储空间设置
            </Space>
          }
          style={{ marginBottom: 16 }}
        >
          <Form.Item
            name="storage_quota_gb"
            label="存储配额 (GB)"
            extra="设置用户可用的最大存储空间。超过配额后将无法上传新文件。"
            rules={[
              { required: true, message: '请输入存储配额' },
              { type: 'number', min: 0.1, message: '存储配额至少为 0.1 GB' },
              { type: 'number', max: 10000, message: '存储配额最大为 10000 GB' }
            ]}
          >
            <InputNumber
              min={0.1}
              max={10000}
              step={1}
              precision={1}
              placeholder="请输入存储配额"
              style={{ width: '100%' }}
              addonAfter="GB"
            />
          </Form.Item>
        </Card>

        <Card
          size="small"
          title={
            <Space>
              <ClockCircleOutlined />
              自动清理设置
            </Space>
          }
        >
          <Form.Item
            name="auto_cleanup_enabled"
            label="启用自动清理"
            valuePropName="checked"
            extra="启用后，系统将自动删除超过指定天数的文件。"
          >
            <Switch checkedChildren="已开启" unCheckedChildren="已关闭" />
          </Form.Item>

          <Form.Item
            shouldUpdate={(prevValues, currentValues) =>
              prevValues.auto_cleanup_enabled !== currentValues.auto_cleanup_enabled
            }
          >
            {({ getFieldValue }) => {
              const autoCleanupEnabled = getFieldValue('auto_cleanup_enabled')
              
              if (!autoCleanupEnabled) {
                return (
                  <Alert
                    message="自动清理未启用"
                    description="文件将不会被自动删除，需要手动删除。"
                    type="default"
                    showIcon
                  />
                )
              }

              return (
                <Form.Item
                  name="auto_cleanup_days"
                  label="自动清理天数"
                  extra={
                    <Space>
                      <DeleteOutlined style={{ color: '#ff4d4f' }} />
                      <Text type="danger">
                        上传时间超过此天数的文件将被自动物理删除，此操作不可恢复！
                      </Text>
                    </Space>
                  }
                  rules={[
                    { required: true, message: '请输入自动清理天数' },
                    { type: 'number', min: 1, message: '自动清理天数至少为 1 天' },
                    { type: 'number', max: 3650, message: '自动清理天数最大为 3650 天' }
                  ]}
                >
                  <InputNumber
                    min={1}
                    max={3650}
                    step={1}
                    placeholder="请输入自动清理天数"
                    style={{ width: '100%' }}
                    addonAfter="天"
                  />
                </Form.Item>
              )
            }}
          </Form.Item>
        </Card>

        <Divider />

        <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
          <Button
            type="primary"
            htmlType="submit"
            loading={saving || loading}
            icon={<SaveOutlined />}
            size="large"
          >
            保存设置
          </Button>
        </Form.Item>
      </Form>
    </div>
  )
}

export default Settings
