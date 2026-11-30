import Login from '../components/Login'

function LoginPage({ onLoginSuccess, theme, onToggleTheme }) {
  return (
    <Login
      onLoginSuccess={onLoginSuccess}
      theme={theme}
      onToggleTheme={onToggleTheme}
    />
  )
}

export default LoginPage
