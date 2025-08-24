'use client'

import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm();

  // If already logged in, redirect away
  useEffect(() => {
    const access = localStorage.getItem('access');
    if (access) router.replace('/');
  }, [router]);

  const onSubmit = async (data) => {
    try {
      // SimpleJWT expects { email, password } by default
      const payload = {
        email: data.email,
        password: data.password,
      };

      const res = await api.post(`${process.env.NEXT_PUBLIC_API_BASE_URL}/auth/jwt/token/`, payload);
      const { access, refresh } = res.data;

      // Save tokens & set user context (decoded from access)
      login({ access, refresh });

      toast.success('Login successful!');
      router.push('/');
    } catch (err) {
      const message = err.response?.data?.detail || 'Login failed';
      toast.error(message);
    }
  };

  return (
    <div className="p-8 max-w-md mx-auto">
      <Toaster position="top-right" />
      <h1 className="text-2xl font-bold mb-4">Login</h1>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <label htmlFor="email" className="block font-medium">Email:</label>
          <input
            id="email"
            type="email"
            className="w-full border border-gray-300 rounded px-3 py-2 mt-1"
            {...register('email', { required: 'Email is required' })}
          />
          {errors.email && (
            <p className="text-red-500 text-sm mt-1">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="block font-medium">Password:</label>
          <input
            id="password"
            type="password"
            className="w-full border border-gray-300 rounded px-3 py-2 mt-1"
            {...register('password', { required: 'Password is required' })}
          />
          {errors.password && (
            <p className="text-red-500 text-sm mt-1">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full py-2 px-4 rounded text-white ${isSubmitting
            ? 'bg-blue-300 cursor-not-allowed'
            : 'bg-blue-600 hover:bg-blue-700'
            }`}
        >
          {isSubmitting ? 'Logging in...' : 'Login'}
        </button>
      </form>
    </div>
  );
}
