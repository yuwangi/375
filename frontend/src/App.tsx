import React, { useState, useEffect } from 'react';
import { Layout, Menu, theme, ConfigProvider, Steps, Button, message, Space, Card, Typography } from 'antd';
import { 
  FileOutlined, 
  SelectOutlined, 
  CheckCircleOutlined,
  QuestionCircleOutlined,
  SettingOutlined,
  ArrowRightOutlined,
  ArrowLeftOutlined
} from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import FileUploadStep from './components/FileUploadStep';
import FeatureSelectionStep from './components/FeatureSelectionStep';
import ResultPreviewStep from './components/ResultPreviewStep';
import HelpCenter from './components/HelpCenter';
import SettingsPage from './components/SettingsPage';
import { IntlProvider, FormattedMessage } from 'react-intl';
import { messages } from './locales';
import enUS from 'antd/locale/en_US';

const { Header, Content, Footer, Sider } = Layout;
const { Title } = Typography;

const App: React.FC = () => {
  const [current, setCurrent] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  const [locale, setLocale] = useState<'zh' | 'en'>('zh');
  const [fileA, setFileA] = useState<any>(null);
  const [fileB, setFileB] = useState<any>(null);
  const [processingResult, setProcessingResult] = useState<any>(null);
  
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  useEffect(() => {
    const checkUpdate = async () => {
      try {
        // @ts-ignore
        const res = await window.electronAPI.checkUpdate();
        if (res.hasUpdate) {
           message.info(`发现新版本 ${res.version}，可前往官网更新。`);
        }
      } catch (e) {
        console.error('Update check failed:', e);
      }
    };
    checkUpdate();
  }, []);

  const steps = [
    { 
      title: <FormattedMessage id="app.step1" />, 
      icon: <FileOutlined />, 
      content: <FileUploadStep onFilesUploaded={(a, b) => { 
        if (a) setFileA(a); 
        if (b) setFileB(b); 
      }} /> 
    },
    { 
      title: <FormattedMessage id="app.step2" />, 
      icon: <SelectOutlined />, 
      content: <FeatureSelectionStep 
        fileA={fileA} 
        fileB={fileB} 
        onProcessingComplete={(res: any) => {
          setProcessingResult(res);
          setCurrent(2); // Jump to preview
        }} 
      /> 
    },
    { 
      title: <FormattedMessage id="app.step3" />, 
      icon: <CheckCircleOutlined />, 
      content: <ResultPreviewStep result={processingResult} /> 
    },
  ];

  const next = () => setCurrent(current + 1);
  const prev = () => setCurrent(current - 1);

  return (
    <IntlProvider locale={locale} messages={messages[locale]}>
      <ConfigProvider 
        locale={locale === 'zh' ? zhCN : enUS}
        theme={{
          token: {
            colorPrimary: '#1677ff',
            borderRadius: 8,
          },
        }}
      >
        <Layout style={{ minHeight: '100vh' }}>
          <Sider 
            collapsible 
            collapsed={collapsed} 
            onCollapse={(value) => setCollapsed(value)}
            theme="light"
            style={{ 
              borderRight: '1px solid #f0f0f0',
              position: 'fixed',
              height: '100vh',
              left: 0,
              zIndex: 100
            }}
          >
            <div style={{ height: 64, margin: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
               <Title level={4} style={{ margin: 0, color: '#1677ff' }}>{collapsed ? 'DFP' : <FormattedMessage id="app.title" />}</Title>
            </div>
            <Menu 
              theme="light" 
              defaultSelectedKeys={['0']} 
              mode="inline" 
              selectedKeys={[String(current)]}
              onClick={({ key }) => {
                 // Allow navigation to all pages
                 setCurrent(parseInt(key));
              }}
              items={[
                { key: '0', icon: <FileOutlined />, label: <FormattedMessage id="app.step1" /> },
                { key: '1', icon: <SelectOutlined />, label: <FormattedMessage id="app.step2" /> },
                { key: '2', icon: <CheckCircleOutlined />, label: <FormattedMessage id="app.step3" /> },
                { type: 'divider' },
                { key: '3', icon: <QuestionCircleOutlined />, label: <FormattedMessage id="app.help" /> },
                { key: '4', icon: <SettingOutlined />, label: <FormattedMessage id="app.settings" /> },
              ]} 
            />
          </Sider>
          <Layout style={{ marginLeft: collapsed ? 80 : 200, transition: 'all 0.2s' }}>
            <Header style={{ padding: '0 24px', background: colorBgContainer, display: 'flex', alignItems: 'center', justifyContent: 'space-between', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
              <Steps size="small" current={current} items={steps.map((item: any) => ({ title: item.title }))} style={{ maxWidth: 600 }} />
              <Space>
                <Button 
                  size="small" 
                  onClick={() => setLocale(locale === 'zh' ? 'en' : 'zh')}
                >
                  {locale === 'zh' ? 'English' : '中文'}
                </Button>
                <Button type="text" icon={<QuestionCircleOutlined />} />
              </Space>
            </Header>
            <Content style={{ margin: '24px', overflow: 'initial' }}>
              <Card className="glass-card" style={{ minHeight: 'calc(100vh - 180px)' }}>
                {current < 3 ? steps[current].content : null}
                {current === 3 && <HelpCenter />}
                {current === 4 && <SettingsPage />}
                
                {current < 3 && (
                  <div style={{ marginTop: 24, display: 'flex', justifyContent: 'center', gap: 16 }}>
                    {current > 0 && (
                      <Button style={{ width: 120 }} onClick={() => prev()} icon={<ArrowLeftOutlined />}><FormattedMessage id="app.prev" /></Button>
                    )}
                    {current < steps.length - 1 && (
                      <Button 
                        type="primary" 
                        style={{ width: 120 }} 
                        onClick={() => next()} 
                        disabled={current === 0 && (!fileA || !fileB)}
                        icon={<ArrowRightOutlined />}
                      >
                        <FormattedMessage id="app.next" />
                      </Button>
                    )}
                    {current === steps.length - 1 && (
                      <Button type="primary" style={{ width: 120 }} onClick={() => message.success(locale === 'zh' ? '已完成！如需重新处理，请在上传文件页面重新上传文件' : 'Completed! Please re-upload files in the upload file page if you need to reprocess.')} icon={<CheckCircleOutlined />}>
                        <FormattedMessage id="app.finish" />
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            </Content>
            <Footer style={{ textAlign: 'center', color: '#8c8c8c' }}>
              <FormattedMessage id="app.title" /> ©2026 Based on Ant Design Pro & Electron
            </Footer>
          </Layout>
        </Layout>
      </ConfigProvider>
    </IntlProvider>
  );
};

export default App;
