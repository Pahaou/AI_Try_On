export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="bg-beige p-8 text-center">
      <p className="mb-4">{message}</p>
      <button type="button" className="button primary" onClick={onRetry}>Thử lại</button>
    </div>
  );
}
