import { useState, type FormEvent } from 'react';
import { Plus, Sign } from './Ink';
import { useLocale } from '../locale';

/* Each way in resolves to whether it worked; the desk itself says why one was refused. */
type Props = {
  busy: boolean;
  /* The button in Telegram or a remembered sign-in is opening the desk right now. */
  opening: boolean;
  askForCode: () => Promise<boolean>;
  openWithCode: (code: string) => Promise<boolean>;
  openWithKey: (key: string) => Promise<boolean>;
};

/* Two ways in: a code the bot sends to the chat that gets the requests, or the operations key. */
export function DeskLogin({ busy, opening, askForCode, openWithCode, openWithKey }: Props) {
  const { t } = useLocale();
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [key, setKey] = useState('');
  const waiting = busy || undefined;
  const submit = (open: () => Promise<boolean>, clear: (value: string) => void) => {
    return async (event: FormEvent) => {
      event.preventDefault();
      if (await open()) clear('');
    };
  };
  return (
    <>
      <h1>
        VlaDDoS <em>Deal Desk.</em>
      </h1>
      <p className="desk-lead" role="status">
        {opening
          ? t('Opening the desk…', 'Открываем стол…')
          : sent
            ? t(
                'The bot has written to you. Press “Sign in” there, or enter the code from the message here.',
                'Бот вам написал. Нажмите там «Войти» или введите здесь код из сообщения.',
              )
            : t(
                'For the person who runs the network. The bot sends a code to the chat that gets the requests, and this browser remembers you for up to 30 days.',
                'Для того, кто ведёт сеть. Бот пришлёт код в чат, куда приходят заявки, и этот браузер будет помнить вас до 30 дней.',
              )}
      </p>
      {!opening && (
        <>
          {sent && (
            <form className="desk-fields" onSubmit={submit(() => openWithCode(code), setCode)}>
              <label data-wide>
                <span>{t('Code from Telegram', 'Код из Telegram')}</span>
                <input
                  autoFocus
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                />
              </label>
              <button className="btn" type="submit" aria-disabled={waiting} aria-busy={waiting}>
                {t('Sign in', 'Войти')}
              </button>
            </form>
          )}
          <button
            className={sent ? 'desk-link' : 'btn'}
            aria-disabled={waiting}
            aria-busy={waiting}
            onClick={async () => {
              if (await askForCode()) setSent(true);
            }}
          >
            {!sent && <Sign name="send" />}
            {sent
              ? t('Send another code', 'Прислать другой код')
              : t('Sign in with Telegram', 'Войти через Telegram')}
          </button>
          <details className="unfold desk-form">
            <summary>
              <Plus />
              {t('Use the operations key', 'Войти по ключу')}
            </summary>
            <form className="desk-fields" onSubmit={submit(() => openWithKey(key), setKey)}>
              <label data-wide>
                <span>{t('Operations key', 'Ключ оператора')}</span>
                <input
                  required
                  type="password"
                  autoComplete="off"
                  value={key}
                  onChange={(event) => setKey(event.target.value)}
                />
                <small>
                  {t(
                    'It stays in this tab only: close it, and the desk is locked again.',
                    'Он живёт только в этой вкладке: закроете её — и стол снова заперт.',
                  )}
                </small>
              </label>
              <button className="btn" type="submit" aria-disabled={waiting} aria-busy={waiting}>
                {t('Open the desk', 'Открыть стол')}
              </button>
            </form>
          </details>
        </>
      )}
    </>
  );
}
