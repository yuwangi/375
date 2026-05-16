import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Transfer, Tag, Space, Typography, Card, Input, Empty, Alert, message, Button, Switch } from 'antd';
import { SearchOutlined, SafetyCertificateOutlined, PlayCircleOutlined, HolderOutlined } from '@ant-design/icons';
import { FormattedMessage, useIntl } from 'react-intl';
import { DndContext, MouseSensor, TouchSensor, useSensor, useSensors, DragOverlay, useDroppable } from '@dnd-kit/core';
import type { DragStartEvent, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { snapCenterToCursor, restrictToWindowEdges } from '@dnd-kit/modifiers';

const { Title, Text, Paragraph } = Typography;

interface FeatureSelectionStepProps {
  fileA: any; // File path or object
  fileB: any;
  onProcessingComplete: (result: any) => void;
}

// Droppable Container Component
interface DroppableContainerProps {
  id: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

const DroppableContainer: React.FC<DroppableContainerProps> = ({ id, children, style }) => {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div ref={setNodeRef} style={{ ...style, position: 'relative' }}>
      {children}
    </div>
  );
};

// Draggable Item Component
interface DraggableItemProps {
  id: string;
  title: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: (id: string, checked: boolean) => void;
}

const DraggableItem: React.FC<DraggableItemProps> = ({ id, title, checked, disabled, onSelect }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    display: 'flex',
    alignItems: 'center',
    padding: '8px 12px',
    backgroundColor: isDragging ? '#e6f7ff' : 'transparent',
    borderBottom: '1px solid #f0f0f0',
    opacity: disabled ? 0.5 : 1,
    cursor: 'default',
    zIndex: isDragging ? 10 : 1,
    width: '100%',
    boxSizing: 'border-box',
    visibility: isDragging ? 'hidden' : 'visible', // Hide the original item when dragging
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="draggable-item"
    >
      <div {...attributes} {...listeners} style={{ cursor: 'grab', marginRight: 12, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <HolderOutlined style={{ color: '#bfbfbf' }} />
      </div>
      <div onClick={() => !disabled && onSelect(id, !checked)} style={{ flex: 1, cursor: 'pointer', display: 'flex', alignItems: 'center', overflow: 'hidden' }}>
        <Text 
          delete={disabled} 
          style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
          title={title}
        >
          {title}
        </Text>
        <Input type="checkbox" checked={checked} readOnly style={{ width: 'auto', marginLeft: 8, flexShrink: 0 }} />
      </div>
    </div>
  );
};

const FeatureSelectionStep: React.FC<FeatureSelectionStepProps> = ({ fileA, fileB, onProcessingComplete }) => {
  const [targetKeys, setTargetKeys] = useState<string[]>([]);
  const [selectedMainKey, setSelectedMainKey] = useState<string | null>(null);
  const intl = useIntl();
  const [columnsA, setColumnsA] = useState<string[]>([]);
  const [columnsB, setColumnsB] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [fuzzyEnabled, setFuzzyEnabled] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: {
        distance: 5,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 5,
      },
    })
  );

  useEffect(() => {
    const loadColumns = async () => {
      if (fileA && fileB) {
        setLoading(true);
        try {
          // @ts-ignore
          if (!window.electronAPI) throw new Error("Electron API not found");

          // @ts-ignore
          const resA = await window.electronAPI.readColumns(fileA.path || fileA.name);
          // @ts-ignore
          const resB = await window.electronAPI.readColumns(fileB.path || fileB.name);
          
          if (resA.success) setColumnsA(resA.columns);
          else message.error(intl.formatMessage({ id: 'feature.readFailA' }, { error: resA.error }));

          if (resB.success) setColumnsB(resB.columns);
          else message.error(intl.formatMessage({ id: 'feature.readFailB' }, { error: resB.error }));
        } catch (e: any) {
          console.error(e);
          message.error(intl.formatMessage({ id: 'feature.loadColsFail' }, { error: e.message }));
        } finally {
          setLoading(false);
        }
      }
    };
    loadColumns();
  }, [fileA, fileB]);

  const handleProcess = async () => {
    if (!selectedMainKey || targetKeys.length === 0) {
      message.warning(intl.formatMessage({ id: 'feature.warnSelect' }));
      return;
    }

    if (!columnsA.includes(selectedMainKey)) {
        message.error(intl.formatMessage({ id: 'feature.errorMainKeyA' }, { key: selectedMainKey }));
        return;
    }

    setLoading(true);
    const msgKey = 'processing-data';
    message.loading({ content: intl.formatMessage({ id: 'app.next' }) + '...', key: msgKey, duration: 0 });
    
    // @ts-ignore
    const removeListener = window.electronAPI.onUpdateProgress((e, data) => {
      if (data && data.percent !== undefined) {
         message.loading({ content: `处理中... ${data.percent}%`, key: msgKey, duration: 0 });
      }
    });

    // @ts-ignore
    const result = await window.electronAPI.processData({
      fileA: fileA.path || fileA.name,
      fileB: fileB.path || fileB.name,
      mainKey: selectedMainKey,
      targetCols: targetKeys,
      fuzzyEnabled
    });
    
    if (removeListener) removeListener();
    message.destroy(msgKey);
    setLoading(false);

    if (result.success) {
      onProcessingComplete({ ...result, targetCols: targetKeys });
      message.success(intl.formatMessage({ id: 'feature.success' }));
    } else {
      message.error(intl.formatMessage({ id: 'feature.fail' }, { error: result.error }));
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeKey = active.id as string;
    const overId = over.id as string;

    // Source to Target
    if (!targetKeys.includes(activeKey)) {
      if (overId === 'transfer-target-list' || targetKeys.includes(overId)) {
        setTargetKeys(prev => [...prev, activeKey]);
        message.success(`已添加列: ${activeKey}`);
      }
    } else {
      // Reorder within target
      if (activeKey !== overId && targetKeys.includes(overId)) {
        setTargetKeys((prev) => {
          const oldIndex = prev.indexOf(activeKey);
          const newIndex = prev.indexOf(overId);
          return arrayMove(prev, oldIndex, newIndex);
        });
      }
    }
  };

  if (!fileA || !fileB) {
    return <Empty description={<FormattedMessage id="feature.empty" />} />;
  }

  const datasource = columnsA.map(col => ({ key: col, title: col, disabled: false }));

  return (
    <div style={{ padding: '20px 0' }}>
      <Title level={3} style={{ textAlign: 'center', marginBottom: 20 }}><FormattedMessage id="feature.title" /></Title>
      
      <Alert
        message={<FormattedMessage id="feature.config" />}
        description={<FormattedMessage id="feature.desc" />}
        type="info"
        showIcon
        style={{ marginBottom: 24 }}
      />

      <Card title={<FormattedMessage id="feature.part1" />} style={{ marginBottom: 24 }} className="glass-card">
        <Paragraph><FormattedMessage id="feature.part1Desc" /></Paragraph>
        <Space wrap>
          {columnsB.map(col => {
            const similar = columnsA.includes(col);
            return (
              <Tag.CheckableTag
                key={col}
                checked={selectedMainKey === col}
                onChange={(checked) => setSelectedMainKey(checked ? col : null)}
                style={{ 
                  fontSize: 14, 
                  padding: '4px 12px',
                  border: similar ? '1px dashed #52c41a' : 'none'
                }}
              >
                {col} {similar && <SafetyCertificateOutlined style={{ color: '#52c41a' }} title="两文件均存在此列" />}
              </Tag.CheckableTag>
            );
          })}
        </Space>
      </Card>

      <Card title={<FormattedMessage id="feature.part2" />} className="glass-card">
        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <Transfer
            dataSource={datasource}
            showSearch
            filterOption={(inputValue, item) => item.title.toLowerCase().includes(inputValue.toLowerCase())}
            targetKeys={targetKeys}
            onChange={(keys) => setTargetKeys(keys as string[])}
            listStyle={{
              width: '45%',
              height: 480, // Increased to account for search and list header
            }}
            operations={['添加列', '移除列']}
            titles={[intl.formatMessage({ id: 'upload.fileA' }), intl.formatMessage({ id: 'feature.part2' })]}
          >
            {({
              direction,
              filteredItems,
              onItemSelect,
              selectedKeys: listSelectedKeys,
            }) => {
              // Ensure consistent order in the right list based on targetKeys
              const baseItems = direction === 'left' 
                ? filteredItems.filter(i => !targetKeys.includes(i.key))
                : targetKeys.map(key => datasource.find(i => i.key === key)).filter(Boolean);
              
              const listId = direction === 'right' ? 'transfer-target-list' : 'transfer-source-list';

              return (
                <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <DroppableContainer 
                    id={listId}
                    style={{ 
                      flex: 1,
                      overflowY: 'auto', 
                      padding: '4px 0', 
                      minHeight: 100,
                      maxHeight: 380, // Constrain list height to prevent overflow
                      backgroundColor: '#fff',
                      border: '1px solid #f0f0f0',
                      borderRadius: '0 0 4px 4px'
                    }}
                  >
                    <SortableContext
                      items={baseItems.map(i => i!.key)}
                      strategy={verticalListSortingStrategy}
                    >
                      {baseItems.map((item) => {
                        const { key, title, disabled } = item!;
                        return (
                          <DraggableItem
                            key={key}
                            id={key}
                            title={title}
                            disabled={disabled}
                            checked={listSelectedKeys.includes(key)}
                            onSelect={(id, checked) => onItemSelect(id, checked)}
                          />
                        );
                      })}
                      {baseItems.length === 0 && (
                        <div style={{ padding: '24px 0', textAlign: 'center' }}>
                           <Text type="secondary"><FormattedMessage id="feature.empty" /></Text>
                        </div>
                      )}
                    </SortableContext>
                  </DroppableContainer>
                </div>
              );
            }}
          </Transfer>
          {createPortal(
            <DragOverlay 
              dropAnimation={null} 
              modifiers={[snapCenterToCursor, restrictToWindowEdges]}
            >
              {activeId ? (
                <div style={{
                  padding: '8px 12px',
                  backgroundColor: '#fff',
                  border: '1px solid #1890ff',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  borderRadius: 4,
                  width: 240,
                  opacity: 0.95,
                  zIndex: 2000,
                  cursor: 'grabbing'
                }}>
                  <HolderOutlined style={{ color: '#1890ff', marginRight: 12 }} />
                  <Text style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{activeId}</Text>
                </div>
              ) : null}
            </DragOverlay>,
            document.body
          )}
        </DndContext>
        
        <div style={{ marginTop: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Space size="middle">
             <Text><FormattedMessage id="feature.fuzzy" /></Text>
             <Switch checked={fuzzyEnabled} onChange={setFuzzyEnabled} />
          </Space>
        </div>
        
        <div style={{ marginTop: 32, textAlign: 'center' }}>
          <Button 
            type="primary" 
            size="large" 
            icon={<PlayCircleOutlined />} 
            onClick={handleProcess}
            loading={loading}
            disabled={loading}
            style={{ width: 240, height: 48, borderRadius: 24 }}
          >
            <FormattedMessage id="feature.start" />
          </Button>
        </div>
      </Card>
      
      {selectedMainKey && targetKeys.length > 0 && (
        <div style={{ marginTop: 24, textAlign: 'center' }}>
          <Tag color="success" icon={<SafetyCertificateOutlined />}>
            <FormattedMessage id="feature.configured" values={{ key: selectedMainKey, count: targetKeys.length }} />
          </Tag>
        </div>
      )}
    </div>
  );
};

export default FeatureSelectionStep;
