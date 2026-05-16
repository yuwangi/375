import React, { useState } from 'react';
import { Upload, message, Card, Row, Col, Typography, Space, Progress, Tag } from 'antd';
import { InboxOutlined, FileExcelOutlined, FileTextOutlined, LinkOutlined } from '@ant-design/icons';
import { FormattedMessage, useIntl } from 'react-intl';
import type { UploadProps } from 'antd';

const { Dragger } = Upload;
const { Text, Title, Paragraph } = Typography;

interface FileInfo {
  name: string;
  size: number;
  type: string;
  status: 'preparing' | 'uploading' | 'completed' | 'error';
  percent: number;
  path?: string; // Keep original path
}

interface FileUploadStepProps {
  onFilesUploaded: (fileA: any, fileB: any) => void;
}

const FileUploadStep: React.FC<FileUploadStepProps> = ({ onFilesUploaded }) => {
  const [fileA, setFileA] = useState<FileInfo | null>(null);
  const [fileB, setFileB] = useState<FileInfo | null>(null);
  const intl = useIntl();

  const getFileIcon = (fileName: string) => {
    if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) return <FileExcelOutlined style={{ color: '#52c41a' }} />;
    if (fileName.endsWith('.csv') || fileName.endsWith('.tsv')) return <FileTextOutlined style={{ color: '#1890ff' }} />;
    return <InboxOutlined />;
  };

  const uploadProps = (type: 'A' | 'B'): UploadProps => ({
    name: 'file',
    multiple: false,
    showUploadList: false,
    accept: '.csv,.xlsx,.xls,.tsv',
    beforeUpload: (file) => {
      const MAX_SIZE = 100 * 1024 * 1024; // 100MB
      
      const isAllowed = ['.csv', '.xlsx', '.xls', '.tsv'].some(ext => file.name.toLowerCase().endsWith(ext));
      if (!isAllowed) {
        message.error(`${file.name} 格式不支持！请上传 CSV, Excel 或 TSV 文件。`);
        return Upload.LIST_IGNORE;
      }
      
      if (file.size > MAX_SIZE) {
        message.error(`${file.name} 文件过大！最大支持 100MB。`);
        return Upload.LIST_IGNORE;
      }
      
      // @ts-ignore
      const filePath = window.electronAPI?.getFilePath ? window.electronAPI.getFilePath(file) : ((file as any).path || (file as any).originFileObj?.path || "");
      const info: FileInfo = {
        name: file.name,
        size: file.size,
        type: file.type,
        status: 'preparing',
        percent: 0,
        path: filePath // Electron-specific path property
      };

      if (type === 'A') setFileA(info);
      else setFileB(info);

      // Real progress using FileReader (Fixed Issue 2: Read full file for accurate 1% progress)
      const reader = new FileReader();
      
      reader.onprogress = (e) => {
        if (e.lengthComputable) {
          const p = Math.floor((e.loaded / e.total) * 100);
          const updated = { 
            ...info, 
            percent: p, 
            status: (p >= 100 ? 'completed' : 'uploading') as any 
          };
          if (type === 'A') setFileA(updated);
          else setFileB(updated);
        }
      };

      reader.onload = () => {
        const updated = { ...info, percent: 100, status: 'completed' as any };
        if (type === 'A') setFileA(updated);
        else setFileB(updated);

        const fileToPass = { ...file, name: file.name, size: file.size, type: file.type, path: filePath }; // Ensure path is cleanly passed
        if (type === 'A') onFilesUploaded(fileToPass, null);
        else if (type === 'B') onFilesUploaded(null, fileToPass);
        message.success(intl.formatMessage({ id: 'upload.success' }, { name: file.name }));
      };

      reader.onerror = () => {
        const updated = { ...info, percent: 0, status: 'error' as any };
        if (type === 'A') setFileA(updated);
        else setFileB(updated);
        message.error(`读取文件失败：${file.name}`);
      };

      // Read the whole file to trigger real progress on local filesystem
      reader.readAsArrayBuffer(file);

      return false; // Prevent actual upload
    },
  });

  const getStatusText = (status: FileInfo['status']) => {
    switch (status) {
      case 'preparing': return <FormattedMessage id="upload.preparing" />;
      case 'uploading': return <FormattedMessage id="upload.uploading" />;
      case 'completed': return <FormattedMessage id="upload.done" />;
      case 'error': return <FormattedMessage id="upload.failed" />;
      default: return <FormattedMessage id="upload.reading" />;
    }
  };

  return (
    <div style={{ padding: '20px 0' }}>
      <Title level={3} style={{ textAlign: 'center', marginBottom: 40 }}><FormattedMessage id="upload.title" /></Title>
      
      <Row gutter={32}>
        <Col span={12}>
          <Card 
            title={<span><Tag color="blue">File A</Tag> <FormattedMessage id="upload.fileA" /></span>} 
            bordered={false} 
            className="glass-card"
            style={{ border: '1px solid #d9d9d9' }}
          >
            <Dragger {...uploadProps('A')}>
              <p className="ant-upload-drag-icon">
                {fileA ? getFileIcon(fileA.name) : <InboxOutlined />}
              </p>
              <p className="ant-upload-text"><FormattedMessage id="upload.drag" /></p>
              <p className="ant-upload-hint"><FormattedMessage id="upload.hint" /></p>
              <div style={{ marginTop: 16 }}>
                <Space size="large">
                  <span title="Excel (.xlsx, .xls)"><FileExcelOutlined style={{ color: '#52c41a', fontSize: 24 }} /> <Text type="secondary" style={{ fontSize: 12 }}>Excel</Text></span>
                  <span title="CSV/TSV (.csv, .tsv)"><FileTextOutlined style={{ color: '#1890ff', fontSize: 24 }} /> <Text type="secondary" style={{ fontSize: 12 }}>CSV/TSV</Text></span>
                </Space>
              </div>
            </Dragger>
            {fileA && (
              <div style={{ marginTop: 20 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Text strong>{fileA.name}</Text>
                  <Progress percent={fileA.percent} status={fileA.status === 'completed' ? 'success' : (fileA.status === 'error' ? 'exception' : 'active')} />
                  <Text type="secondary"><FormattedMessage id="upload.status" />: {getStatusText(fileA.status)}</Text>
                </Space>
              </div>
            )}
          </Card>
        </Col>
        
        <Col span={12}>
          <Card 
            title={<span><Tag color="cyan">File B</Tag> <FormattedMessage id="upload.fileB" /></span>} 
            bordered={false} 
            className="glass-card"
            style={{ border: '1px solid #d9d9d9' }}
          >
            <Dragger {...uploadProps('B')}>
              <p className="ant-upload-drag-icon">
                {fileB ? getFileIcon(fileB.name) : <InboxOutlined />}
              </p>
              <p className="ant-upload-text"><FormattedMessage id="upload.drag" /></p>
              <p className="ant-upload-hint"><FormattedMessage id="upload.hint" /></p>
              <div style={{ marginTop: 16 }}>
                <Space size="large">
                  <span title="Excel (.xlsx, .xls)"><FileExcelOutlined style={{ color: '#52c41a', fontSize: 24 }} /> <Text type="secondary" style={{ fontSize: 12 }}>Excel</Text></span>
                  <span title="CSV/TSV (.csv, .tsv)"><FileTextOutlined style={{ color: '#1890ff', fontSize: 24 }} /> <Text type="secondary" style={{ fontSize: 12 }}>CSV/TSV</Text></span>
                </Space>
              </div>
            </Dragger>
            {fileB && (
              <div style={{ marginTop: 20 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  <Text strong>{fileB.name}</Text>
                  <Progress percent={fileB.percent} status={fileB.status === 'completed' ? 'success' : (fileB.status === 'error' ? 'exception' : 'active')} />
                  <Text type="secondary"><FormattedMessage id="upload.status" />: {getStatusText(fileB.status)}</Text>
                </Space>
              </div>
            )}
          </Card>
        </Col>
      </Row>

      <div style={{ marginTop: 40, background: '#fffbe6', padding: 16, borderRadius: 8, border: '1px solid #ffe58f' }}>
        <Space>
          <LinkOutlined style={{ color: '#faad14' }} />
          <Text strong><FormattedMessage id="upload.guide" />：</Text>
        </Space>
        <Paragraph style={{ marginTop: 8, marginLeft: 24, marginBottom: 0 }}>
          <FormattedMessage id="upload.guideDesc" />
        </Paragraph>
      </div>
    </div>
  );
};

export default FileUploadStep;
