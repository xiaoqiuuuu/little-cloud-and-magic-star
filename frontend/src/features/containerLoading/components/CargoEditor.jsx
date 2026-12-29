import { Button, Tooltip } from 'antd';
import {
  DeleteOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { MAX_BOXES } from '../constants.js';
import { createCargoRow } from '../model.js';


function CargoEditor({
  lines,
  onChange,
  disabled,
  validation,
}) {
  const errorByIndex = new Map(
    validation.invalidRows.map((row) => [row.index, row]),
  );

  const updateRow = (index, field, value) => {
    const next = lines.map((line, lineIndex) => (
      lineIndex === index ? { ...line, [field]: value } : line
    ));
    onChange(next);
  };

  const addRow = () => {
    onChange([...lines, createCargoRow({}, lines.length)]);
  };

  const removeRow = (index) => {
    onChange(lines.filter((_, lineIndex) => lineIndex !== index));
  };

  return (
    <section className="cl-card cl-cargo-card">
      <div className="cl-section-head">
        <div>
          <h3>货物清单</h3>
          <p>先正放；末端最多 5 列会按高/大件在下重排，最后整柜向柜内压紧；仍放不下才侧放。长、宽、高最多两位小数。</p>
        </div>
        <span className="cl-count-pill">
          {lines.length} 行 · {validation.totalBoxes} 件
        </span>
      </div>

      <div className="cl-table-scroll">
        <table className="cl-cargo-table">
          <thead>
            <tr>
              <th className="cl-col-index">#</th>
              <th className="cl-col-color">颜色*</th>
              <th className="cl-col-name">名称*</th>
              <th className="cl-col-qty">件数*</th>
              <th className="cl-col-dim">长 cm*</th>
              <th className="cl-col-dim">宽 cm*</th>
              <th className="cl-col-dim">高 cm*</th>
              <th className="cl-col-priority">优先级</th>
              <th className="cl-col-action">操作</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const rowError = errorByIndex.get(index);
              return (
                <FragmentRow
                  key={line.id}
                  line={line}
                  index={index}
                  rowError={rowError}
                  disabled={disabled}
                  onUpdate={updateRow}
                  onRemove={removeRow}
                />
              );
            })}
          </tbody>
        </table>
        {lines.length === 0 && (
          <div className="cl-cargo-empty">还没有货物行，点击下方按钮添加。</div>
        )}
      </div>

      <div className="cl-cargo-footer">
        <Button
          icon={<PlusOutlined />}
          onClick={addRow}
          disabled={disabled}
          className="cl-dashed-button"
        >
          添加货物
        </Button>
        <span className="cl-cargo-helper">
          最多 {MAX_BOXES} 件 · 长宽高 1–1000 cm · 件数为正整数 · 优先级 1–10（1 最先装，默认 10）
        </span>
      </div>

      {validation.errors.length > 0 && (
        <ul className="cl-form-notes">
          {validation.errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
    </section>
  );
}


function FragmentRow({
  line,
  index,
  rowError,
  disabled,
  onUpdate,
  onRemove,
}) {
  const field = (name) => line[name] || '';
  const input = (name, label, options = {}) => (
    <input
      className="cl-table-input"
      aria-label={`第 ${index + 1} 行${label}`}
      value={field(name)}
      disabled={disabled}
      onChange={(event) => onUpdate(index, name, event.target.value)}
      {...options}
    />
  );

  return (
    <>
      <tr className={rowError ? 'has-error' : undefined}>
        <td className="cl-col-index">{index + 1}</td>
        <td className="cl-col-color">
          <input
            className="cl-color-input"
            type="color"
            aria-label={`第 ${index + 1} 行颜色`}
            value={(field('color') || '#4e8fcc').toLowerCase()}
            disabled={disabled}
            onChange={(event) => onUpdate(index, 'color', event.target.value)}
          />
        </td>
        <td className="cl-col-name">
          {input('name', '名称', {
            type: 'text',
            maxLength: 80,
            placeholder: '例如：五金配件',
          })}
        </td>
        <td className="cl-col-qty">
          {input('quantity', '件数', {
            type: 'text',
            inputMode: 'numeric',
            placeholder: '1',
          })}
        </td>
        <td className="cl-col-dim">
          {input('length', '长', {
            type: 'text',
            inputMode: 'decimal',
            placeholder: '0.00',
          })}
        </td>
        <td className="cl-col-dim">
          {input('width', '宽', {
            type: 'text',
            inputMode: 'decimal',
            placeholder: '0.00',
          })}
        </td>
        <td className="cl-col-dim">
          {input('height', '高', {
            type: 'text',
            inputMode: 'decimal',
            placeholder: '0.00',
          })}
        </td>
        <td className="cl-col-priority">
          {input('priority', '优先级', {
            type: 'text',
            inputMode: 'numeric',
            placeholder: '10',
            maxLength: 2,
          })}
        </td>
        <td className="cl-col-action">
          <Tooltip title="删除这一行">
            <Button
              type="text"
              danger
              size="small"
              icon={<DeleteOutlined />}
              aria-label={`删除第 ${index + 1} 行`}
              disabled={disabled}
              onClick={() => onRemove(index)}
            />
          </Tooltip>
        </td>
      </tr>
      {rowError && (
        <tr className="cl-cargo-error-row">
          <td colSpan={9}>
            第 {index + 1} 行：{Object.values(rowError.errors).join('；')}。这一行不会参与装柜计算。
          </td>
        </tr>
      )}
    </>
  );
}


export default CargoEditor;
