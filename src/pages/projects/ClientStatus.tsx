export default function ClientStatus({ active }: { active: boolean }) {
  return (
    <span className={`client-status ${active ? 'is-active' : 'is-inactive'}`}>
      <span aria-hidden="true" />
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}
