'use client';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import Header from '@/components/Header';
import Sidebar from '@/components/Sidebar';
import Loading from '@/components/Loading';
import './css/globals.css';

function AppLayout({ children }) {
  const { user, loading } = useAuth(); // get login state

  <Loading loading={loading} />

  const isLoggedIn = !!user;

  return (
    <>
      {!loading && !isLoggedIn && <Header />}

      <main className="flex">
        {isLoggedIn && <Sidebar />}
        <div className="flex-1">{children}</div>
      </main>
    </>
  );
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <AppLayout>{children}</AppLayout>
        </AuthProvider>
      </body>
    </html>
  );
}
