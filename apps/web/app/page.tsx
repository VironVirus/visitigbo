export default function HomePage() {
  const appName = process.env.APP_NAME ?? 'Travel Igbo';
  return (
    <main>
      <h1>{appName}</h1>
      <p>South East Nigeria hotel marketplace foundation</p>
    </main>
  );
}
