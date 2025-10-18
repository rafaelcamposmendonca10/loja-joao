import { useState } from 'react'
import { supabase, debugSupabaseError } from '@/lib/supabase'
import { formatError } from '@/lib/errorUtils'

export interface AdminUser {
  id: number
  username: string
  email: string
  full_name: string
  is_active: boolean
}

export interface LoginCredentials {
  username: string
  password: string
}

export function useAdminAuth() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fallback para autenticação simples quando banco não está configurado
  const loginFallback = async (credentials: LoginCredentials): Promise<boolean> => {
    console.log('🔄 Usando autenticação simples como fallback')

    // Usar credenciais hardcoded como fallback
    if (credentials.username === 'admin' && credentials.password === 'bella123') {
      const fallbackUser: AdminUser = {
        id: 1,
        username: 'admin',
        email: 'admin@minhaloja.com',
        full_name: 'Administrador',
        is_active: true
      }

      setUser(fallbackUser)
      localStorage.setItem('admin_authenticated', 'true')
      localStorage.setItem('admin_user', JSON.stringify(fallbackUser))

      console.log('✅ Login fallback válido')
      return true
    } else {
      console.log('❌ Credenciais fallback inválidas')
      setError('Usuário ou senha incorretos (usando autenticação simples)')
      return false
    }
  }

  // Fazer login
  const login = async (credentials: LoginCredentials): Promise<boolean> => {
    try {
      setLoading(true)
      setError(null)

      // Validação básica
      if (!credentials.username.trim() || !credentials.password.trim()) {
        setError('Usuário e senha são obrigatórios')
        return false
      }

      console.log('🔐 Tentando login admin:', credentials.username)

      // Chamar função do banco para validar login
      const { data, error } = await supabase.rpc('validate_admin_login', {
        input_username: credentials.username,
        input_password: credentials.password
      })

      if (error) {
        debugSupabaseError(error, 'validate_admin_login')
        console.error('❌ Erro na validação:', formatError(error))

        // Verificar se é erro de função não encontrada e usar fallback
        const errorMsg = formatError(error)
        if (errorMsg.includes('function') && errorMsg.includes('does not exist')) {
          console.warn('⚠️ Função SQL não existe, usando autenticação simples como fallback')
          return await loginFallback(credentials)
        }

        throw new Error(errorMsg)
      }

      if (data && data.length > 0) {
        const adminUser = data[0] as AdminUser
        console.log('✅ Login válido:', adminUser.username)
        
        setUser(adminUser)
        
        // Salvar no localStorage para manter sessão
        localStorage.setItem('admin_authenticated', 'true')
        localStorage.setItem('admin_user', JSON.stringify(adminUser))
        
        return true
      } else {
        console.log('❌ Credenciais inválidas')
        setError('Usuário ou senha incorretos')
        return false
      }

    } catch (err) {
      console.error('❌ Erro no login:', formatError(err))
      const errorMessage = formatError(err) || 'Erro ao fazer login'
      setError(errorMessage)
      return false
    } finally {
      setLoading(false)
    }
  }

  // Fazer logout
  const logout = () => {
    setUser(null)
    localStorage.removeItem('admin_authenticated')
    localStorage.removeItem('admin_user')
    console.log('👋 Logout realizado')
  }

  // Verificar se está autenticado (restaurar sessão)
  const checkAuth = (): boolean => {
    try {
      const isAuth = localStorage.getItem('admin_authenticated')
      const userData = localStorage.getItem('admin_user')

      if (isAuth === 'true' && userData) {
        try {
          const adminUser = JSON.parse(userData) as AdminUser
          setUser(adminUser)
          return true
        } catch (parseError) {
          console.error('Erro ao fazer parse dos dados do usuário:', parseError)
          // Limpar dados corrompidos
          localStorage.removeItem('admin_authenticated')
          localStorage.removeItem('admin_user')
          return false
        }
      }

      return false
    } catch (error) {
      console.error('Erro ao verificar autenticação:', formatError(error))
      return false
    }
  }

  // Trocar senha
  const changePassword = async (oldPassword: string, newPassword: string): Promise<boolean> => {
    try {
      if (!user) {
        setError('Usuário não está logado')
        return false
      }

      setLoading(true)
      setError(null)

      const { data, error } = await supabase.rpc('change_admin_password', {
        input_username: user.username,
        old_password: oldPassword,
        new_password: newPassword
      })

      if (error) {
        debugSupabaseError(error, 'change_admin_password')
        console.error('❌ Erro ao trocar senha:', formatError(error))
        throw new Error(formatError(error))
      }

      if (data === true) {
        console.log('✅ Senha alterada com sucesso')
        return true
      } else {
        setError('Senha atual incorreta')
        return false
      }

    } catch (err) {
      console.error('❌ Erro ao trocar senha:', formatError(err))
      const errorMessage = formatError(err) || 'Erro ao trocar senha'
      setError(errorMessage)
      return false
    } finally {
      setLoading(false)
    }
  }

  return {
    user,
    loading,
    error,
    login,
    logout,
    checkAuth,
    changePassword,
    isAuthenticated: !!user,
    clearError: () => setError(null)
  }
}
