import React, { useState, useEffect } from 'react'
import { Card, Progress, Statistic, Row, Col, Skeleton, Tag } from 'antd'
import {
  HddOutlined,
  FileOutlined,
  ClockCircleOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons'
import { settingsApi } from '../api'
import moment from 'moment'

function StorageInfo({ refreshTrigger }) {
  const [loading, setLoading] = useState(true)
  const [storageInfo, setStorageInfo] = useState(null)

  useEffect(() => {
    loadStorageInfo()
  }, [refreshTrigger])

  const loadStorageInfo = async () => {
    try {
      setLoading(true)
      const response = await settingsApi.getStorageInfo()
      setStorageInfo(response.data)
    } catch (error) {
      console.error('Failed to load storage info:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  if (loading) {
    return (
      <Card className="storage-card">
        <Skeleton active />
      </Card>
    )
  }

  if (!storageInfo) {
    return null
  }

  const usedPercent = (storageInfo.used_bytes / storageInfo.quota_bytes) * 100
  const progressColor = usedPercent > 90 ? '#ff4d4f' : usedPercent > 70 ? '#faad14' : '#52c41a'

  return (
    <Card className="storage-card">
      <Row gutter={24}>
        <Col xs={24} md={12}>
          <div style={{ marginBottom: 16 }}>
            <Statistic
              title="存储空间使用情况"
              value={storageInfo.used_gb.toFixed(2)}
              suffix={`/ ${storageInfo.quota_gb.toFixed(2)} GB`}
              prefix={<HddOutlined />}
            />
            <Progress
              percent={Math.min(usedPercent.toFixed(1), 100)}
              strokeColor={progressColor}
              className="progress-bar"
              format={() => `${formatBytes(storageInfo.used_bytes)} / ${formatBytes(storageInfo.quota_bytes)}`}
            />
          </div>
        </Col>
        
        <Col xs={24} md={12}>
          <Row gutter={16}>
            <Col span={12}>
              <Statistic
                title="文件总数"
                value={storageInfo.file_count}
                prefix={<FileOutlined />}
              />
            </Col>
            <Col span={12}>
              <Statistic
                title="可用空间"
                value={storageInfo.available_gb.toFixed(2)}
                suffix="GB"
                valueStyle={{ color: storageInfo.available_gb > 0 ? '#52c41a' : '#ff4d4f' }}
              />
            </Col>
          </Row>
          
          <div style={{ marginTop: 16, padding: 12, background: '#fafafa', borderRadius: 4 }}>
            {storageInfo.auto_cleanup_enabled ? (
              <Tag color="green" icon={<ClockCircleOutlined />}>
                自动清理已启用：{storageInfo.auto_cleanup_days} 天前的文件将自动清理
              </Tag>
            ) : (
              <Tag color="default" icon={<SafetyCertificateOutlined />}>
                自动清理未启用
              </Tag>
            )}
          </div>
        </Col>
      </Row>
    </Card>
  )
}

export default StorageInfo
