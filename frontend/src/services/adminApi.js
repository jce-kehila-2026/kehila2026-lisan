import i18n from '../i18n/index.js';
import { getLevelLabel, labelToStoredLevel, normalizeLevel } from '../utils/levels.js';

import { apiRequest } from './apiClient.js';

// No silent default passwords: student passwords are the ID number and must
// be entered explicitly by the admin.
const requirePassword = (password) => {
  const value = typeof password === 'string' ? password.trim() : '';
  if (!value) {
    throw new Error(i18n.t('admin.passwordRequired'));
  }
  return value;
};

// Every admin call goes through the shared client: failures are thrown, a
// 401 ends the session. Nothing here may ever substitute placeholder data.
const request = apiRequest;

const normalizeTeacherIds = (user) => {
  if (Array.isArray(user.teacherIds)) {
    return user.teacherIds;
  }

  if (user.teacherId) {
    return [user.teacherId];
  }

  return [];
};

const mapUserToStudent = (user) => ({
  id: user.id,
  name: user.name || '',
  email: user.email || '',
  // Admin pages work with display labels (א1..ג); cefrLevel is the content level.
  level: getLevelLabel(user.level, user.levelLabel),
  cefrLevel: normalizeLevel(user.level),
  language: user.language || 'ar',
  role: user.role || 'student',
  status: user.isActive === false ? 'suspended' : 'active',
  teacherIds: normalizeTeacherIds(user),
  lastLoginAt: user.lastLoginAt || null,
  createdAt: user.createdAt || null
});

const mapUserToTeacher = (user) => ({
  id: user.id,
  name: user.name || '',
  email: user.email || '',
  role: user.role || 'teacher',
  level: user.level || '',
  levels: Array.isArray(user.levels) ? user.levels : [],
  levelFocus: user.levelFocus || '',
  language: user.language || 'ar',
  status: user.isActive === false ? 'suspended' : 'active',
  createdAt: user.createdAt || null,
  lastLoginAt: user.lastLoginAt || null
});

export const getAllUsers = async () => {
  const data = await request('/admin/users');
  return Array.isArray(data.users) ? data.users : [];
};

// What the dashboard calls "waiting for review": words students added that no
// one has classified yet, plus AI conversations no one has reviewed yet.
export const getPendingReviewCount = async () => {
  const [wordsData, conversationsData] = await Promise.all([
    request('/admin/words/pending'),
    request('/admin/conversations?reviewStatus=pending&page=1&limit=1'),
  ]);

  const pendingWords = Array.isArray(wordsData.words) ? wordsData.words.length : 0;
  const pendingConversations = Number(conversationsData.pagination?.total) || 0;

  return pendingWords + pendingConversations;
};

export const reviewConversation = async (id, action, notes = '') =>
  request(`/admin/conversations/${encodeURIComponent(id)}/${action}`, {
    method: 'PUT',
    body: JSON.stringify({ notes }),
  });

export const getStudents = async () => {
  const data = await request('/admin/users');

  const students = data.users
    .filter((user) => user.role === 'student')
    .map(mapUserToStudent);

  return { students };
};

export const getStudent = async (id) => {
  const data = await request('/admin/users');

  const student = data.users
    .filter((user) => user.role === 'student')
    .map(mapUserToStudent)
    .find((item) => item.id === id);

  if (!student) {
    throw new Error('התלמידה לא נמצאה');
  }

  return { student };
};

export const createStudent = async (student) => {
  const data = await request('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: student.email,
      password: requirePassword(student.password),
      name: student.name,
      role: 'student',
      ...labelToStoredLevel(student.level),
      language: student.language || 'ar',
      teacherIds: Array.isArray(student.teacherIds) ? student.teacherIds : []
    })
  });

  return {
    student: mapUserToStudent(data.user)
  };
};

export const updateStudent = async (id, student) => {
  const body = {
    name: student.name,
    email: student.email,
    ...(student.level !== undefined ? labelToStoredLevel(student.level) : {}),
    language: student.language,
    teacherIds: Array.isArray(student.teacherIds) ? student.teacherIds : [],
    isActive: student.status ? student.status !== 'suspended' : undefined
  };

  if (student.password && student.password.trim() !== '') {
    body.password = student.password;
  }

  const data = await request(`/admin/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  });

  return {
    success: data.success,
    student: {
      id,
      ...student,
      password: ''
    }
  };
};

export const deleteStudent = async (id) => {
  return request(`/admin/users/${id}`, {
    method: 'DELETE'
  });
};

export const toggleStudentSuspension = async (id) => {
  const { student } = await getStudent(id);

  const nextStatus =
    student.status === 'suspended' ? 'active' : 'suspended';

  await updateStudent(id, {
    ...student,
    status: nextStatus
  });

  return {
    student: {
      ...student,
      status: nextStatus
    }
  };
};

export const getTeachers = async ({ includeReviewers = false } = {}) => {
  const data = await request('/admin/users');

  const teachers = data.users
    .filter((user) =>
      user.role === 'teacher' ||
      user.role === 'admin' ||
      (includeReviewers && user.role === 'reviewer'))
    .map(mapUserToTeacher);

  return { teachers };
};

export const updateTeacher = async (id, teacher) => {
  const body = {
    name: teacher.name,
    email: teacher.email,
    role: teacher.role || 'teacher',
    levels: Array.isArray(teacher.levels) ? teacher.levels : [],
    levelFocus: Array.isArray(teacher.levels)
      ? teacher.levels.join(', ')
      : teacher.levelFocus,
    language: teacher.language,
    isActive: teacher.status ? teacher.status !== 'suspended' : undefined
  };

  if (teacher.password && teacher.password.trim() !== '') {
    body.password = teacher.password;
  }

  const data = await request(`/admin/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body)
  });

  return {
    success: data.success,
    teacher: {
      id,
      ...teacher,
      password: ''
    }
  };
};

export const deleteTeacher = async (id) => {
  return request(`/admin/users/${id}`, {
    method: 'DELETE'
  });
};

export const assignStudentsToTeacher = async (teacherId, studentIds) => {
  const updatedStudents = [];

  for (const studentId of studentIds) {
    const { student } = await getStudent(studentId);

    const currentTeacherIds = Array.isArray(student.teacherIds)
      ? student.teacherIds
      : [];

    const nextTeacherIds = [...new Set([...currentTeacherIds, teacherId])];

    await updateStudent(studentId, {
      ...student,
      teacherIds: nextTeacherIds
    });

    updatedStudents.push({
      id: studentId,
      teacherIds: nextTeacherIds
    });
  }

  return {
    teacher: { id: teacherId },
    students: updatedStudents
  };
};

export const createTeacher = async (teacher) => {
  const data = await request('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: teacher.email,
      password: requirePassword(teacher.password),
      name: teacher.name,
      role: 'teacher',
      language: teacher.language || 'ar'
    })
  });

  return {
    teacher: mapUserToTeacher(data.user)
  };
};

export const createAdmin = async (admin) => {
  const data = await request('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: admin.email,
      password: requirePassword(admin.password),
      name: admin.name,
      role: 'admin',
      language: admin.language || 'ar'
    })
  });

  return {
    admin: {
      id: data.user.id,
      name: data.user.name,
      email: data.user.email,
      role: data.user.role
    }
  };
};

export const createUser = async (user) => {
  const data = await request('/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      password: requirePassword(user.password),
      name: user.name,
      role: user.role,
      language: user.language || 'ar',
      ...(user.role === 'student' ? labelToStoredLevel(user.level) : {}),
      levels: Array.isArray(user.levels) ? user.levels : [],
      levelFocus: Array.isArray(user.levels) ? user.levels.join(', ') : '',
      teacherIds: Array.isArray(user.teacherIds)
        ? user.teacherIds
        : []
    })
  });

  return {
    user: data.user
  };
};

export const getFullAnalytics = async ({ from, to, search } = {}) => {
  const params = new URLSearchParams();

  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (search) params.set('search', search);

  const query = params.toString();

  return request(`/admin/analytics/full${query ? `?${query}` : ''}`);
};

// ── Reviewer feedback approval queue (admin only) ─────────────────────────
export const getReviewFeedback = async (status = 'pending') =>
  request(`/admin/ai-feedback?status=${encodeURIComponent(status)}`);

export const approveReviewFeedback = async (id, { ruleText, level }) =>
  request(`/admin/ai-feedback/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: JSON.stringify({ ruleText, level })
  });

export const rejectReviewFeedback = async (id, reason = '') =>
  request(`/admin/ai-feedback/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason })
  });

export const getAiCorrections = async () => request('/admin/ai-corrections');

export const setAiCorrectionActive = async (id, active) =>
  request(`/admin/ai-corrections/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ active })
  });

export const getAiCorrectionSummaries = async () => request('/admin/ai-correction-summaries');

export const updateAiCorrectionSummary = async (level, text) =>
  request(`/admin/ai-correction-summaries/${encodeURIComponent(level)}`, {
    method: 'PUT',
    body: JSON.stringify({ text })
  });

export const regenerateAiCorrectionSummary = async (level) =>
  request(`/admin/ai-correction-summaries/${encodeURIComponent(level)}/regenerate`, { method: 'POST' });

export const revertAiCorrectionSummary = async (level) =>
  request(`/admin/ai-correction-summaries/${encodeURIComponent(level)}/revert`, { method: 'POST' });
