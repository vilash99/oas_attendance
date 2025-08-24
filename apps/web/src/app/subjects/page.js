'use client'

import { useEffect, useState, useCallback, useMemo } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { Edit, Trash2 } from 'lucide-react';
import Pagination from '@/components/Pagination';
import SearchBar from '@/components/SearchBar';
import Loading from '@/components/Loading';
import ContentHeader from '@/components/ContentHeader';
import SubjectModal from '@/app/subjects/SubjectModal';

const API_URL = `${process.env.NEXT_PUBLIC_API_BASE_URL}/subjects/`;

export default function SubjectsPage() {
  const { user, loading: authLoading, profile } = useAuth();
  const router = useRouter();

  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ name: '', classes: '' });
  const [editId, setEditId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const [page, setPage] = useState(1);
  const [pageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  // Permissions: IsAdminOrTeacherReadOnly -> Admin can write, Teacher read-only.
  const isAdmin = useMemo(() => profile?.role === 'Admin', [profile]);

  const fetchSubjects = useCallback(async () => {
    try {
      setLoading(true);

      const { data } = await api.get(API_URL, {
        params: {
          page,
          page_size: pageSize,
          search: searchTerm.trim() || undefined,
        }
      });

      // DRF pagination typically returns: { count, next, previous, results }
      const results = Array.isArray(data?.results) ? data.results : data?.data || [];
      const count = typeof data?.count === 'number' ? data.count : data?.total || results.length;

      setSubjects(results);
      setTotalPages(Math.max(1, Math.ceil((count || 0) / pageSize)));
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to fetch subjects';

      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchTerm]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    fetchSubjects();
  }, [authLoading, user, page, pageSize, searchTerm, fetchSubjects, router]);

  const openModal = (subject = null) => {
    if (subject) {
      setForm({ name: subject.name, classes: subject.classes });
      setEditId(subject.id);
    } else {
      setForm({ name: '', classes: '' });
      setEditId(null);
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditId(null);
    setForm({ name: '', classes: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, classes } = form;
    if (!name || !classes) {
      toast.error('Please fill in both name and classes.');
      return;
    }

    const payload = { name, classes };

    try {
      if (editId) {
        await api.put(`${API_URL}${editId}/`, payload);
      } else {
        await api.post(API_URL, payload);
      }

      closeModal();
      await fetchSubjects();
      toast.success(`Subject ${editId ? 'updated' : 'created'} successfully!`);
    } catch (err) {
      // DRF ValidationError shape: { field: ["error"] } or {"non_field_errors": [...]}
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
    if (!confirm('Are you sure you want to delete this subject?')) return;

    try {
      await api.delete(`${API_URL}${id}/`);
      await fetchSubjects();
      toast.success('Subject deleted successfully!');
    } catch (err) {
      const message =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        'Delete failed';
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen p-6 bg-gray-100">
      <Toaster position="top-right" />
      <Loading loading={loading} />

      <div>
        <ContentHeader
          title="Subjects"
          isAdmin={isAdmin}
          openModal={isAdmin ? openModal : undefined}
          buttonText="Add New Subject"
        />

        <SearchBar
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          setPage={setPage}
          setSearchTerm={setSearchTerm}
          placeHolders="subject, classes"
        />

        <section className="bg-white rounded shadow p-4">
          <h3 className="text-lg font-semibold mb-4">All Subjects</h3>

          {subjects.length === 0 ? (
            <p className="text-gray-500">No subjects found.</p>
          ) : (
            <table className="min-w-full">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Classes</th>
                  {isAdmin && <th className="py-2 px-3">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {subjects.map((subject) => (
                  <tr key={subject.id} className="border-t">
                    <td className="py-2 px-3">{subject.name}</td>
                    <td className="py-2 px-3">{subject.classes}</td>
                    {isAdmin && (
                      <td className="py-2 px-3 flex gap-4">
                        <button
                          onClick={() => openModal(subject)}
                          className="text-blue-600 hover:text-blue-800 cursor-pointer"
                          title="Edit"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(subject.id)}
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

      {isModalOpen && (
        <SubjectModal
          editId={editId}
          handleSubmit={handleSubmit}
          form={form}
          setForm={setForm}
          closeModal={closeModal}
        />
      )}
    </div>
  );
}
