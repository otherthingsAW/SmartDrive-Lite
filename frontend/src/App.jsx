import React, { useState, useEffect } from 'react'
import { Layout, Button, Modal, message } from 'antd'
import {
  UploadOutlined,
  TagOutlined,
  SettingOutlined,
  CloudOutlined
} from '@ant-design/icons'
import StorageInfo from './components/StorageInfo'
import FileList from './components/FileList'
import FileUpload from './components/FileUpload'
import TagManager from './components/TagManager'
import Settings from './components/Settings'
import { tagApi } from './api'

const { Header, Content } = Layout

function App() {
  const [uploadModalVisible, setUploadModalVisible] = useState(false)
  const [tagModalVisible, setTagModalVisible] = useState(false)
  const [settingsModalVisible, setSettingsModalVisible] = useState(false)
  const [tags, setTags] = useState([])
  const [refreshTrigger, setRefreshTrigger] = useState(0)

  useEffect(() => {
    loadTags()
  }, [])

  const loadTags = async () => {
    try {
      const response = await tagApi.getTags()
      setTags(response.data)
    } catch (error) {
      message.error('加载标签失败')
    }
  }

  const handleRefresh = () => {
    setRefreshTrigger(prev => prev + 1)
  }

  return (
    <Layout className="app-layout">
      <Header className="header">
        <div className="header-title">
          <CloudOutlined style={{ marginRight: 8 }} />
          SmartDrive Lite
        </div>
        <div className="header-actions">
          <Button
            type="primary"
            icon={<UploadOutlined />}
            onClick={() => setUploadModalVisible(true)}
          >
            上传文件
          </Button>
          <Button
            icon={<TagOutlined />}
            onClick={() => setTagModalVisible(true)}
          >
            标签管理
          </Button>
          <Button
            icon={<SettingOutlined />}
            onClick={() => setSettingsModalVisible(true)}
          >
            设置
          </Button>
        </div>
      </Header>
      
      <Content className="main-content">
        <StorageInfo refreshTrigger={refreshTrigger} />
        <FileList
          tags={tags}
          refreshTrigger={refreshTrigger}
          onRefresh={handleRefresh}
        />
      </Content>

      <Modal
        title="上传文件"
        open={uploadModalVisible}
        onCancel={() => setUploadModalVisible(false)}
        footer={null}
        width={600}
        destroyOnClose
      >
        <FileUpload
          tags={tags}
          onSuccess={() => {
            setUploadModalVisible(false)
            handleRefresh()
            message.success('文件上传成功')
          }}
          onClose={() => setUploadModalVisible(false)}
        />
      </Modal>

      <Modal
        title="标签管理"
        open={tagModalVisible}
        onCancel={() => setTagModalVisible(false)}
        footer={null}
        width={600}
        destroyOnClose
      >
        <TagManager
          tags={tags}
          onTagsChange={(newTags) => {
            setTags(newTags)
            handleRefresh()
          }}
        />
      </Modal>

      <Modal
        title="系统设置"
        open={settingsModalVisible}
        onCancel={() => setSettingsModalVisible(false)}
        footer={null}
        width={500}
        destroyOnClose
      >
        <Settings onSuccess={handleRefresh} />
      </Modal>
    </Layout>
  )
}

export default App
