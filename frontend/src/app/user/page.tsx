// src/app/user/page.js
'use client'
import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { useRouter } from 'next/navigation'
import WelcomeScreen from '@/components/user/WelcomeScreen'
import SearchScreen from '../../components/user/SearchScreen'

export default function UserPage() {
  const [currentScreen, setCurrentScreen] = useState('welcome')
  const router = useRouter()

  const handleContinue = () => setCurrentScreen('search')
  const handleBack = () => {
    if (currentScreen === 'search') {
      setCurrentScreen('welcome')
    } else {
      router.push('/')
    }
  }

  return (
    <div className="min-h-screen">
      {currentScreen === 'welcome' ? (
        <WelcomeScreen onContinue={handleContinue} />
      ) : (
        <SearchScreen onBack={handleBack} />
      )}
    </div>
  )
}