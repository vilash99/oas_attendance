import Link from 'next/link';
import { FaUserCircle } from 'react-icons/fa';

const Header = () => {
  return (
    <header className="bg-white shadow-md p-4">
      <div className="container mx-auto flex justify-between items-center">
        {/* App Icon and Title */}
        <div className="flex items-center space-x-2">
          <FaUserCircle className="text-blue-600 text-2xl" />
          <span className="text-xl font-semibold text-gray-800">Attendance System</span>
        </div>

        {/* Navigation Links */}
        <nav className="flex space-x-4">
          <Link href="/login" className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium transition">
            Login
          </Link>
          <Link href="/signup" className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 font-medium transition">
            Sign Up
          </Link>
        </nav>
      </div>
    </header>
  );
};

export default Header;
