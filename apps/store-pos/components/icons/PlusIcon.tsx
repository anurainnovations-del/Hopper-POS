export default function PlusIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="15"
      height="15"
      viewBox="0 0 15 15"
      fill="none"
    >
      <path
        d="M7.5 0.5V14.5M0.5 7.5H14.5"
        stroke="var(--secondary)"
        strokeWidth="3"
      />
    </svg>
  );
}
