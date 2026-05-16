import React, { useState } from 'react';
import { Card, Form, Switch, Select, Button, message, Divider, Typography, Input } from 'antd';
import { SaveOutlined, ReloadOutlined } from '@ant-design/icons';

const { Title } = Typography;

const SettingsPage: React.FC = () => {
    const [loading, setLoading] = useState(false);

    const handleSave = () => {
        setLoading(true);
        setTimeout(() => {
            setLoading(false);
            message.success('设置已保存');
        }, 800);
    };

    return (
        <div style={{ padding: '0 20px 40px' }}>
            <Title level={2} style={{ textAlign: 'center', marginBottom: 40 }}>
                系统设置
            </Title>
            
            <Card className="glass-card" style={{ maxWidth: 800, margin: '0 auto' }}>
                <Form layout="vertical" initialValues={{ theme: 'light', autoBackup: true, excelMode: 'xlsx' }}>
                    
                    <Divider orientation="left">常规设置</Divider>
                    
                    <Form.Item label="界面主题" name="theme">
                        <Select options={[
                            { value: 'light', label: '简约亮色' },
                            // { value: 'dark', label: '深邃暗色 (开发中)' }
                        ]} />
                    </Form.Item>

                    <Form.Item label="默认导出格式" name="excelMode">
                         <Select options={[
                            { value: 'xlsx', label: 'Excel (.xlsx)' },
                            { value: 'csv', label: 'CSV (.csv)' }
                        ]} />
                    </Form.Item>

                    <Divider orientation="left">数据处理</Divider>

                    <Form.Item label="自动备份原始文件" name="autoBackup" valuePropName="checked" help="建议开启，以防数据丢失">
                        <Switch />
                    </Form.Item>

                    <Form.Item label="模糊匹配灵敏度">
                         <Select defaultValue="medium" options={[
                            { value: 'high', label: '高 (更严格)' },
                            { value: 'medium', label: '中 (推荐)' },
                            { value: 'low', label: '低 (更多建议)' }
                        ]} />
                    </Form.Item>

                     <Divider />
                     
                     <Form.Item>
                         <Button type="primary" icon={<SaveOutlined />} onClick={handleSave} loading={loading} block size="large">
                             保存并应用
                         </Button>
                     </Form.Item>
                     
                     <div style={{ textAlign: 'center', marginTop: 10 }}>
                         <Button type="link" icon={<ReloadOutlined />} onClick={() => message.info('已重置为默认设置')}>恢复默认</Button>
                     </div>
                </Form>
            </Card>
        </div>
    );
};

export default SettingsPage;
