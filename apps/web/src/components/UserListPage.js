'use client'

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { Edit, Trash2, Check, X } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchBar from '@/components/SearchBar';
import Loading from '@/components/Loading';
import ContentHeader from '@/components/ContentHeader';
import UserModal from '@/components/Modal/UserModal';

const API_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL}/users/`;

export default function UserListPage({ role }) {
  const { user, loading: authLoading, profile } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ name: '', email: '', phone: '', classes: [] });
  const [editId, setEditId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  const isAdmin = useMemo(() => profile?.role === 'Admin', [profile]);

  // Fetch all classes for the current org
  const fetchOptions = useCallback(async () => {
    try {
      setLoading(true);
      const base = process.env.NEXT_PUBLIC_API_BASE_URL;
      const [classesRes] = await Promise.all([
        api.get(`${base}/classes/options/`),
      ]);
      setClasses(classesRes.data || []);
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch classes';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);

      const { data } = await api.get(`${API_URL}?role=${role}`, {
        params: {
          page,
          page_size: pageSize,
          search: searchTerm.trim() || undefined,
        }
      });

      // DRF pagination typically returns: { count, next, previous, results }
      const results = Array.isArray(data?.results) ? data.results : data?.data || [];
      const count = typeof data?.count === 'number' ? data.count : data?.total || results.length;

      setUsers(results);
      setTotalPages(Math.max(1, Math.ceil((count || 0) / pageSize)));
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        `Failed to fetch ${role.toLowerCase()}s`;
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchTerm, role]);

  // For loading options once
  const didLoadOptions = useRef(false);
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (didLoadOptions.current) return;
    didLoadOptions.current = true;

    fetchOptions();
  }, [authLoading, user, router, fetchOptions]);

  // Fetch users when filters change
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    fetchUsers();
  }, [authLoading, user, page, pageSize, searchTerm, fetchUsers, router]);

  const openModal = (u = null) => {
    if (u) {
      // Map server classes -> array of class IDs; serializer returns { class_info: { id, name } }
      const classIds = Array.from(
        new Set((u.classes || [])
          .map((uc) => String(uc.id))
          .filter(Boolean))
      );

      setForm({
        name: u.name || '',
        email: u.email || '',
        phone: u.phone || '',
        classes: classIds,
      });
      setEditId(u.id);
    } else {
      setForm({ name: '', email: '', phone: '', classes: [] });
      setEditId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditId(null);
    setForm({ name: '', email: '', phone: '', classes: [] });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, phone, classes: classIds } = form;
    if (!name || !email || !classIds.length) {
      toast.error('Please fill in name, email, and class.');
      return;
    }

    try {
      const payload = {
        name,
        email,
        phone,
        role,
        classes_write: classIds.map((classId) => ({ classId })),
      };


      if (editId) {
        await api.put(`${API_URL}${editId}/`, payload);
      } else {
        await api.post(API_URL, payload);
      }

      closeModal();
      await fetchUsers();
      toast.success(`${role} ${editId ? 'updated' : 'created'} successfully!`);
    } catch (err) {
      const data = err?.response?.data;
      const firstField = data && typeof data === 'object' ? Object.keys(data)[0] : null;
      const firstError =
        firstField && Array.isArray(data[firstField]) ? data[firstField][0] : null;

      const message =
        firstError ||
        data?.detail ||
        data?.message ||
        err?.message ||
        'Action failed';
      toast.error(message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm(`Are you sure you want to delete this ${role.toLowerCase()}?`)) return;

    try {
      await api.delete(`${API_URL}${id}/`);
      await fetchUsers();
      toast.success(`${role} deleted successfully!`);
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Delete failed';
      toast.error(message);
    }
  };

  function BoolIcon({ value, onClick, clickable }) {
    if (clickable) {
      return (
        <span onClick={onClick} className="cursor-pointer">
          {value === true ? (
            <Check className="text-green-500 w-5 h-5 inline" />
          ) : (
            <X className="text-red-500 w-5 h-5 inline" />
          )}
        </span>
      );
    }

    if (value === true) return <Check className="text-green-500 w-5 h-5 inline" />;
    if (value === false) return <X className="text-red-500 w-5 h-5 inline" />;
    return <span>-</span>;
  }

  const handleToggleActive = async (user) => {
    if (!isAdmin) return;
    const confirmMsg = `Are you sure you want to mark this user as ${user.is_active ? 'inactive' : 'active'}?`;
    if (window.confirm(confirmMsg)) {
      try {
        await api.patch(`${API_URL}${user.id}/`, { is_active: !user.is_active });
        toast.success(`User marked as ${!user.is_active ? 'active' : 'inactive'}.`);
        await fetchUsers();
      } catch (err) {
        const message =
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          err?.message ||
          'Update failed';
        toast.error(message);
      }
    }
  };

  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <Toaster position="top-right" />
      <Loading loading={loading} />

      <div>
        <ContentHeader
          title={` ${role}s `}
          isAdmin={isAdmin}
          openModal={isAdmin ? openModal : undefined}
          buttonText={` Add New ${role} `}
        />

        <SearchBar
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          setPage={setPage}
          setSearchTerm={setSearchTerm}
          placeHolders="names, emails"
        />

        <section className="bg-white rounded shadow p-4">
          <h3 className="text-lg font-semibold mb-4">All {role}s</h3>

          {users.length === 0 ? (
            <p className="text-gray-500">No {role.toLowerCase()}s found.</p>
          ) : (
            <table className="min-w-full">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Phone</th>
                  <th className="py-2 px-3">Assigned Classes</th>
                  <th className="py-2 px-3">Blacklisted?</th>
                  <th className="py-2 px-3">Active?</th>
                  <th className="py-2 px-3">First Login?</th>
                  {isAdmin && <th className="py-2 px-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t">
                    <td className="py-2 px-3">{u.name}</td>
                    <td className="py-2 px-3">{u.email}</td>
                    <td className="py-2 px-3">{u.phone || '-'}</td>

                    <td className="py-2 px-3 w-[200px] align-top">
                      <div className="flex flex-wrap gap-2">
                        {(u.classes ?? []).map((uc, idx) => (
                          <span
                            key={uc?.id ?? idx}
                            className="inline-block px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-semibold shadow"
                          >
                            {uc?.name ?? uc?.id}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="py-2 px-3">
                      <BoolIcon value={u.is_blacklisted} />
                    </td>
                    <td className="py-2 px-3">
                      <BoolIcon
                        value={u.is_active}
                        clickable={isAdmin}
                        onClick={() => handleToggleActive(u)}
                      />
                    </td>
                    <td className="py-2 px-3">
                      <BoolIcon value={u.is_first_login} />
                    </td>
                    {isAdmin && (
                      <td className="py-2 px-3 flex gap-4">
                        <button
                          onClick={() => openModal(u)}
                          className="text-blue-600 hover:text-blue-800 cursor-pointer"
                          title="Edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(u.id)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          <Pagination page={page} setPage={setPage} totalPages={totalPages} />
        </section>
      </div>

      {/* Modal for Add/Edit */}
      {isModalOpen && (
        <UserModal
          editId={editId}
          handleSubmit={handleSubmit}
          form={form}
          setForm={setForm}
          closeModal={closeModal}
          role={role}
          classes={classes}
        />
      )}
    </div>
  );
}
