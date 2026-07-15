const ROLE_STYLES = {
  owner: 'bg-brand-100 text-brand-700',
  editor: 'bg-emerald-100 text-emerald-700',
  viewer: 'bg-slate-200 text-slate-700'
};

export default function RoleBadge({ role }) {
  const style = ROLE_STYLES[role] || ROLE_STYLES.viewer;
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${style}`}>
      {role}
    </span>
  );
}
