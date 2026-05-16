import React, { useState } from 'react';
import { Table, Tag, Typography, Card, Button, Space, Divider, Empty, Modal, Select, Radio, message, Alert } from 'antd';
import { DownloadOutlined, FolderOpenOutlined } from '@ant-design/icons';
import { FormattedMessage, useIntl } from 'react-intl';

const { Title, Text } = Typography;
const { Option } = Select;

interface ResultPreviewStepProps {
  result: any;
}

const ResultPreviewStep: React.FC<ResultPreviewStepProps> = ({ result }) => {
  const [pageSize, setPageSize] = useState(10);
  const intl = useIntl();
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);
  const [exportFormat, setExportFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [csvDelimiter, setCsvDelimiter] = useState<',' | ';' | '\t'>(',');
  const [isExporting, setIsExporting] = useState(false);

  if (!result) {
    return <Empty description="暂无处理结果，请先完成前两步" />;
  }

  const { preview, successRate, resultData, originalFileB } = result;
  
  const parsedSuccessRate = parseFloat(successRate);
  const isLowSuccessRate = parsedSuccessRate < 80;

  // Extract columns from the first preview row
  const previewColumns = Object.keys(preview[0] || {}).map(key => ({
    title: key,
    dataIndex: key,
    key: key,
    sorter: (a: any, b: any) => {
      const valA = a[key] ?? '';
      const valB = b[key] ?? '';
      return String(valA).localeCompare(String(valB));
    },
    filters: Array.from(new Set(preview.map((item: any) => item[key]))).slice(0, 10).map(val => ({
      text: val === null ? 'NULL' : String(val),
      value: val as React.Key
    })),
    onFilter: (value: any, record: any) => record[key] === value,
    render: (text: any, record: any) => {
      const isNull = text === null || text === undefined || text === '';
      const isTarget = result.targetCols?.includes(key);
      // Determine if it's a feature in B but not in A (target col but null)
      const missingFeature = isTarget && isNull;
      
      return (
        <div style={{ 
          background: missingFeature ? '#fff2e8' : (isTarget ? '#f6ffed' : 'transparent'), // orange for missing, green for matched target
          padding: '4px 8px', 
          borderRadius: 4,
          minWidth: 50,
          border: missingFeature ? '1px solid #ffbb96' : 'none'
        }}>
          {isNull ? 'NULL' : String(text)}
        </div>
      );
    }
  }));

  const handleOpenFolder = () => {
    // @ts-ignore
    window.electronAPI.openPath(result.outputPath || originalFileB);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      // @ts-ignore
      const res = await window.electronAPI.exportData({
        data: resultData,
        originalPath: originalFileB,
        format: exportFormat,
        delimiter: csvDelimiter
      });

      if (res.success) {
        message.success(intl.formatMessage({ id: 'export.success' }, { path: res.outputPath }));
        setIsExportModalVisible(false);
        // @ts-ignore
        window.electronAPI.logFrontend({ level: 'info', message: 'User exported data', data: { format: exportFormat } });
      } else {
        message.error(intl.formatMessage({ id: 'export.fail' }, { error: res.error }));
      }
    } catch (e: any) {
      message.error(`导出时出错：${e.message}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div style={{ padding: '20px 0' }}>
      <Title level={3} style={{ textAlign: 'center', marginBottom: 20 }}><FormattedMessage id="preview.title" /></Title>
      
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Tag color={parsedSuccessRate >= 80 ? "green" : "orange"}>
            {parsedSuccessRate >= 80 ? <FormattedMessage id="preview.success" /> : <FormattedMessage id="preview.lowRate" />}
          </Tag>
          <Text type="secondary"><FormattedMessage id="preview.rate" values={{ rate: result.successRate }} /></Text>
        </Space>
        <Space>
          <Button icon={<FolderOpenOutlined />} onClick={handleOpenFolder}><FormattedMessage id="preview.openFolder" /></Button>
          <Button type="primary" icon={<DownloadOutlined />} onClick={() => setIsExportModalVisible(true)}><FormattedMessage id="preview.export" /></Button>
        </Space>
      </div>

      {isLowSuccessRate && (
        <Alert
          message="匹配成功率低于 80%"
          description="部分数据未能成功匹配，请检查主键选择是否正确，或尝试开启模糊匹配功能以提高成功率。"
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Card className="glass-card" styles={{ body: { padding: 0 } }}>
        <Table 
          dataSource={preview} 
          columns={previewColumns} 
          size="small" 
          pagination={{ pageSize, onChange: (p, s) => setPageSize(s) }}
          scroll={{ y: 400, x: 'max-content' }}
          rowKey={(record, index) => index?.toString() || 'row'}
        />
      </Card>

      <div style={{ marginTop: 24, textAlign: 'center' }}>
        <Divider>Tips</Divider>
        <Text type="secondary">
          <FormattedMessage id="preview.hint" />
        </Text>
      </div>

      <Modal
        title={<FormattedMessage id="export.modalTitle" />}
        open={isExportModalVisible}
        onOk={handleExport}
        onCancel={() => setIsExportModalVisible(false)}
        confirmLoading={isExporting}
        okText={<FormattedMessage id="export.confirm" />}
        cancelText={<FormattedMessage id="export.cancel" />}
      >
        <div style={{ margin: '16px 0' }}>
          <Space direction="vertical" style={{ width: '100%' }}>
            <div>
              <Text strong><FormattedMessage id="export.format" /></Text>
              <Radio.Group value={exportFormat} onChange={(e) => setExportFormat(e.target.value)}>
                <Radio value="xlsx">Excel (.xlsx)</Radio>
                <Radio value="csv">CSV (.csv)</Radio>
              </Radio.Group>
            </div>
            
            {exportFormat === 'csv' && (
              <div style={{ marginTop: 12 }}>
                <Text strong><FormattedMessage id="export.delimiter" /></Text>
                <Select value={csvDelimiter} style={{ width: 120, marginLeft: 8 }} onChange={setCsvDelimiter}>
                  <Option value=",">Comma (,)</Option>
                  <Option value=";">Semicolon (;)</Option>
                  <Option value="\t">Tab (\t)</Option>
                </Select>
              </div>
            )}
          </Space>
        </div>
      </Modal>
    </div>
  );
};

export default ResultPreviewStep;
