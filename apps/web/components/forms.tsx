'use client';

// Các thành phần form dùng chung (chạy trên trình duyệt).
// Server Action được truyền vào từ Server Component; useActionState giữ kết quả (lỗi / thành công) để hiển thị.
import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from 'react';
import type { ActionState } from '@/lib/actions';

type Action = (state: ActionState, form: FormData) => Promise<ActionState>;

const PendingContext = createContext(false);

export function ActionForm({
  action,
  children,
  className,
  confirm,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  confirm?: string; // hỏi lại trước khi gửi (thao tác khó hoàn tác)
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  // Chỉ xoá các ô khi lưu THÀNH CÔNG. Khi lỗi, giữ nguyên số đã nhập để người dùng sửa.
  // (Nếu dùng <form action={...}>, React 19 luôn xoá form sau khi gửi, kể cả khi lỗi.)
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <PendingContext.Provider value={pending}>
        <fieldset disabled={pending}>{children}</fieldset>
      </PendingContext.Provider>
      {state?.error && (
        <p className="alert alert-error" role="alert">
          {state.error}
        </p>
      )}
      {state?.ok && <p className="alert alert-ok">{state.ok}</p>}
    </form>
  );
}

export function SubmitButton({
  children,
  className = 'btn',
  pendingText = 'Đang xử lý…',
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
}) {
  const pending = useContext(PendingContext);
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
