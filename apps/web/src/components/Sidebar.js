'use client'

import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { FaEllipsisV } from 'react-icons/fa';
import Link from 'next/link';

const Sidebar = () => {
  const { user, profile, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null; // Hide if not logged in

  const displayName = profile?.name ?? 'User';
  const orgName = profile?.organization_name ?? 'Organization';

  return (
    <aside className="w-64 bg-gray-800 min-h-screen p-4 shadow-md text-gray-200">
      {/* Company logo and name */}
      <div className="mb-6">
        <img src="/images/logo.png" alt="Company Logo" className="w-12 h-12 mb-2" />
        <h1 className="text-lg font-bold">{orgName}</h1>
      </div>

      {/* User info */}
      <div className="mb-6 relative">
        <div
          className="flex justify-between items-center cursor-pointer"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          <span className="font-medium">{displayName}</span>
          <FaEllipsisV />
        </div>
        {menuOpen && (
          <div className="absolute bg-gray-600 shadow-md mt-2 rounded w-full z-10">
            <button
              onClick={() => alert('Manage account')}
              className="block w-full text-left px-4 py-2 hover:bg-gray-500"
            >
              Manage Account
            </button>
            <button
              onClick={logout}
              className="block w-full text-left px-4 py-2 hover:bg-gray-500"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>

      {/* Navigation links */}
      <nav className="flex flex-col space-y-2">
        <Link href="/" className="hover:bg-gray-500">Dashboard</Link>
        <Link href="/classes/" className="hover:bg-gray-500">Classes</Link>
        <Link href="/students/" className="hover:bg-gray-500">Students</Link>
        <Link href="/teachers/" className="hover:bg-gray-500">Teachers</Link>
        <Link href="/subjects/" className="hover:bg-gray-500">Subjects</Link>
        <Link href="/time-slots/" className="hover:bg-gray-500">Time Slots</Link>
      </nav>
    </aside>
  );
};

export default Sidebar;
