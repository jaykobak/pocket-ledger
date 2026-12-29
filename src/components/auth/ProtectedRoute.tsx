import { Navigate, Outlet } from 'react-router-dom'

import { useAuth } from '../../contexts/AuthContext'

function ProtectedRoute() {
  const { user, loading } = useAuth()

  // Wait until Supabase finishes checking the session.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-gray-500">
          Checking your session...
        </p>
      </div>
    )
  }

  // Redirect users who are not logged in.
  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Allow authenticated users to access the requested page.
  return <Outlet />
}

export default ProtectedRoute
