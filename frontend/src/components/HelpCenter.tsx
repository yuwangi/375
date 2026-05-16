import React from 'react';
import { Typography, Collapse, Card, Space, Divider } from 'antd';
import { QuestionCircleOutlined, FileExcelOutlined, SafetyCertificateOutlined, BgColorsOutlined } from '@ant-design/icons';

const { Title, Paragraph, Text } = Typography;

const HelpCenter: React.FC = () => {
  const items = [
    {
      key: '1',
      label: '如何开始使用只读文件补充工具？',
      children: <p>只需按照三个步骤操作：1. 上传数据文件（源文件A和目标文件B）；2. 选择匹配的主键和需要补充的列；3. 预览结果并导出。</p>,
    },
    {
      key: '2',
      label: '支持哪些文件格式？',
      children: <p>目前支持 Excel (.xlsx, .xls)、CSV (.csv) 和 TSV (.tsv) 格式。建议文件大小不超过 100MB 以保证处理速度。</p>,
    },
    {
      key: '3',
      label: '什么是“主键”？',
      children: <p>主键是两个文件中都存在的唯一标识列（例如“身份证号”、“学号”或“产品ID”）。系统利用主键来匹配两个文件中的行。</p>,
    },
    {
      key: '4',
      label: '数据安全吗？',
      children: <p>绝对安全。本应用由于是纯离线运行，所有数据处理均在您的本地电脑完成，不会上传到任何服务器。</p>,
    },
  ];

  return (
    <div style={{ padding: '0 20px 40px' }}>
      <Title level={2} style={{ textAlign: 'center', marginBottom: 40 }}>
        <QuestionCircleOutlined /> 帮助中心
      </Title>

      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        <Card title="常见问题 (FAQ)" className="glass-card">
          <Collapse items={items} ghost />
        </Card>

        <Card title="操作指南" className="glass-card">
          <Space direction="vertical">
            <Text strong><FileExcelOutlined /> 文件准备</Text>
            <Paragraph>确保您的Excel或CSV文件的第一行是标题行。如果文件中有合并单元格，建议先取消合并。</Paragraph>
            <Divider style={{ margin: '12px 0' }} />
            <Text strong>匹配技巧</Text>
            <Paragraph>系统会自动根据列名相似度推荐主键。如果推荐不准确，您可以手动从下拉菜单中选择。</Paragraph>
          </Space>
        </Card>

        <Card title="关于我们" className="glass-card">
            <Paragraph>
                本工具由 GraviProcessor 团队开发，旨在提高数据处理效率。
                <br />
                版本: v1.0.0
            </Paragraph>
        </Card>
      </Space>
    </div>
  );
};

export default HelpCenter;
