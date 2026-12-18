import { Navigate, Route, Routes } from 'react-router-dom'

import AccountsPage from './pages/AccountsPage'
import AccountDashboardPage from './pages/AccountDashboardPage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<AccountsPage />} />

      <Route
        path="/accounts/:accountId"
        element={<AccountDashboardPage />}
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App