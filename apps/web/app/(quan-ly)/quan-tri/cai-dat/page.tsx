import { redirect } from 'next/navigation';
import { ActionForm, SubmitButton } from '@/components/forms';
import { PageHead } from '@/components/ui';
import { api } from '@/lib/api';
import { can, getMe } from '@/lib/session';
import { toggleSetting } from '../kho/actions';

export const metadata = { title: 'Cài đặt' };

interface Setting {
  key: string;
  value: boolean;
  default: boolean;
  label: string;
  description: string;
}

export default async function SettingsPage() {
  const me = await getMe();
  if (!can(me)) redirect('/quan-tri'); // chỉ Chủ; API cũng chặn PATCH với vai trò khác
  const settings = await api<Setting[]>('/settings');

  return (
    <>
      <PageHead title="Cài đặt" sub="Mỗi lần đổi đều ghi vào nhật ký (ai, lúc nào, giá trị cũ → mới)" />
      {settings.map((s) => (
        <div className="card" key={s.key}>
          <div className="page-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 style={{ margin: 0 }}>
                {s.label} {s.value ? <span className="badge green">Đang bật</span> : <span className="badge">Đang tắt</span>}
              </h2>
              <p className="muted" style={{ margin: '6px 0 0' }}>
                {s.description} Mặc định: {s.default ? 'bật' : 'tắt'}.
              </p>
            </div>
            <ActionForm action={toggleSetting.bind(null, s.key, !s.value)}>
              <SubmitButton className={s.value ? 'btn ghost' : 'btn gold'}>{s.value ? 'Tắt' : 'Bật'}</SubmitButton>
            </ActionForm>
          </div>
        </div>
      ))}
    </>
  );
}
