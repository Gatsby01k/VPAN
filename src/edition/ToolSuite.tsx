import { NLink as Link } from '../components/NetworkLayout';
import { ArrowUpRight } from 'lucide-react';
import { useLocale } from '../locale';
import { label } from '../network';
import { toolSuite } from '../toolSuite';
import { Kept } from './Kept';
import './tool-suite.css';

/* The six tools as cards: the scene, what the tool answers and what it hands back. On the tools
   page the tools that live there are plain in-page anchors. */
export function ToolSuite({ here = false }: { here?: boolean }) {
  const { t, language } = useLocale();
  return (
    <ol className="suite">
      {toolSuite.map((tool, index) => {
        const inner = (
          <>
            <span className="suite-art" aria-hidden="true">
              <img src={tool.art} alt="" width={800} height={533} loading="lazy" decoding="async" />
            </span>
            <span className="suite-n" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            <strong className="suite-name">{label(tool.name, language)}</strong>
            <ArrowUpRight className="suite-arrow" size={20} aria-hidden="true" />
            <span className="suite-question">
              <Kept>{t(tool.question.en, tool.question.ru)}</Kept>
            </span>
            <span className="suite-gives">{t(tool.gives.en, tool.gives.ru)}</span>
          </>
        );
        return (
          <li key={tool.id}>
            {'hash' in tool ? (
              here ? (
                <a className="suite-card" href={'#' + tool.hash}>
                  {inner}
                </a>
              ) : (
                <Link className="suite-card" to={'/tools#' + tool.hash}>
                  {inner}
                </Link>
              )
            ) : (
              <Link className="suite-card" to={tool.to}>
                {inner}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
