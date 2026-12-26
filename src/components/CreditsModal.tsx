import { PRACTICE_CHAR_COUNT } from '../lib/characters';
import { FONTS } from '../lib/fonts';
import { Icon } from './Icon';
import { Modal } from './Modal';

interface CreditsModalProps {
  open: boolean;
  onClose: () => void;
}

export function CreditsModal({ open, onClose }: CreditsModalProps) {
  const base = import.meta.env.BASE_URL;

  return (
    <Modal
      open={open}
      onClose={onClose}
      titleId="credits-title"
      eyebrow="版权与致谢"
      title="好字，来自开放的字库"
      wide
    >
      <p className="credits-intro">
        见字只打包了十种开源字风的必要字形子集，没有使用任何商业字库，也没有使用第三方网页模板或 UI 组件库。字体仅做子集化，字形设计未被修改。
      </p>

      <ul className="credits-fonts">
        {FONTS.map((font) => (
          <li key={font.id} className="credits-font">
            <span className="credits-font__glyph" style={{ fontFamily: `"${font.family}"` }} aria-hidden="true">
              {font.previewChar}
            </span>
            <div className="credits-font__main">
              <strong>{font.name}</strong>
              <span>
                {font.category} · {font.enName}
              </span>
              <small>{font.license}</small>
            </div>
            <div className="credits-font__links">
              <a href={font.sourceUrl} target="_blank" rel="noreferrer noopener">
                字体来源
                <Icon name="arrow-up-right" size={12} />
              </a>
              <a href={`${base}licenses/${font.id}.txt`} target="_blank" rel="noreferrer noopener">
                授权文本
              </a>
            </div>
          </li>
        ))}
      </ul>

      <section className="credits-block">
        <h3>笔画与笔顺数据</h3>
        <p>
          {PRACTICE_CHAR_COUNT} 个练习字的标准笔顺与笔画中线来自{' '}
          <a href="https://github.com/chanind/hanzi-writer-data" target="_blank" rel="noreferrer noopener">
            hanzi-writer-data
          </a>{' '}
          /{' '}
          <a href="https://github.com/skishore/makemeahanzi" target="_blank" rel="noreferrer noopener">
            Make Me a Hanzi
          </a>
          ，其数据源自 Arphic Technology 字体，并依照 Arphic Public License 使用。项目只内置了练习所需的 {PRACTICE_CHAR_COUNT} 个字。
        </p>
        <a href={`${base}licenses/arphic-public-license.txt`} target="_blank" rel="noreferrer noopener">
          查看 Arphic Public License
          <Icon name="arrow-up-right" size={12} />
        </a>
      </section>

      <section className="credits-block">
        <h3>界面与工具</h3>
        <p>
          书写、评分、字风比对、本地存储和界面交互均为本作品原创实现。运行时只使用 React（MIT）渲染界面，使用浏览器原生 Canvas 2D 与
          IndexedDB；Vite、vite-plugin-pwa / Workbox 等构建期工具均为 MIT 许可，不包含任何第三方评分模型或云端服务。
        </p>
        <p className="credits-small">
          评分算法是启发式的，用来帮助练习规范，不代表客观书法评价；字风匹配度也只是笔形相近的参考。
        </p>
      </section>
    </Modal>
  );
}
