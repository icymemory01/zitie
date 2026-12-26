import { Icon } from './Icon';
import { Modal } from './Modal';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenCredits: () => void;
}

const STEPS = [
  {
    ordinal: '一',
    title: '选字，也选一支顺手的笔',
    body: '在字帖里选一课，再从这一课没写过的字里勾选本页要写的字：至少 1 个，最多可选剩余字数。写完这一页再选剩下的，直到这一课选完。笔架可选铅笔、钢笔、圆珠笔、中性笔或马克笔；五支笔都是等宽笔，切换只影响之后写下的笔画。',
  },
  {
    ordinal: '二',
    title: '先开始，再在格里落笔',
    body: '先点「开始书写」才会接收笔迹；未开写时可以拖动格子或拖右下角缩放。描红时范字会在纸下，默写时它先退到幕后。松开笔，系统自动从结构、笔画、笔顺、居中、大小、平稳六个角度给出反馈。',
  },
  {
    ordinal: '三',
    title: '写完点确定，再看分析',
    body: '这一页写完点「确定」，会弹出本字或整页的最终分析。字形还没写完整时会先问是否结束；结束后未写的格子不计入，未完整的格子按字形完整度折算。本页结束后会自动回到选字，继续选剩下的字。',
  },
  {
    ordinal: '四',
    title: '用十个字，认识自己的字风',
    body: '去「测字」依次写完十字，系统会与十种开源字相比较。只有匹配度超过 50% 的字风才会出现在结果里；点「选它练」，它就会成为之后字帖的范字。',
  },
];

export function HelpModal({ open, onClose, onOpenCredits }: HelpModalProps) {
  return (
    <Modal open={open} onClose={onClose} titleId="help-title" eyebrow="使用手记" title="提笔之前，先读四行">
      <ol className="help-steps">
        {STEPS.map((step) => (
          <li key={step.ordinal} className="help-step">
            <span className="help-step__num" aria-hidden="true">
              {step.ordinal}
            </span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="help-note">
        <Icon name="lock" size={16} />
        <p>
          见字是纯前端应用。笔迹、偏好、测字结果都只存在这台设备的浏览器里，不上传服务器；首次打开并加载完成后，断网也能继续写。
        </p>
      </div>
      <div className="help-actions">
        <button type="button" className="text-button" onClick={onOpenCredits}>
          查看字体与第三方致谢
          <Icon name="arrow-up-right" size={14} />
        </button>
      </div>
    </Modal>
  );
}
