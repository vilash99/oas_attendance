'use client'

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import Loading from '@/components/Loading';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  <Loading loading={loading} />

  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <div className="max-w-4xl mx-auto">
        <div className="bg-gray-700 shadow-lg rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-gray-100 mb-4">
            Welcome to Online Attendance System
          </h1>
        </div>
      </div>
    </div>
  );
}
