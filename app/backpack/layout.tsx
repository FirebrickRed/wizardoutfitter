// The wizard drawer + app shell now live in the root layout, so backpack needs
// no special layout. Kept as a pass-through for any future backpack-only chrome.
export default function BackpackLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
