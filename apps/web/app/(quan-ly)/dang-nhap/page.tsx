import type { Metadata } from 'next';
import { ActionForm, SubmitButton } from '@/components/forms';
import { login } from './actions';

export const metadata: Metadata = { title: 'Đăng nhập' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand-name" style={{ fontSize: 26 }}>
          Nông sản Phù Sa
        </div>
        <p className="muted" style={{ marginTop: 0 }}>
          Hệ thống quản lý bán sỉ
        </p>
        {sp['het-phien'] && <p className="alert alert-info">Phiên đăng nhập đã hết, vui lòng đăng nhập lại.</p>}

        <ActionForm action={login}>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
          </div>
          <div className="field">
            <label htmlFor="password">Mật khẩu</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <SubmitButton className="btn" >Đăng nhập</SubmitButton>
        </ActionForm>

        <div className="demo-accounts">
          Tài khoản demo (mật khẩu <code>PhuSa@2026</code>):
          <br />
          <code>chu@phusa.test</code> · <code>ketoan@phusa.test</code> · <code>kinhdoanh@phusa.test</code> ·{' '}
          <code>kho@phusa.test</code>
        </div>
      </div>
    </div>
  );
}
