// src/app/admin/page.js
'use client'
import { useRouter } from 'next/navigation'
import { Button } from '../../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card'

export default function AdminPage() {
  const router = useRouter()
  
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      {<div className="min-h-screen bg-gray-50 p-8">
      <div className="container mx-auto max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold">-Admin Dashboard-</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-6">Welcome to the admin dashboard. Manage races, photos, and system settings here.</p>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-2">Race Management</h3>
                    <p className="text-gray-600">Create and manage race events</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-2">Photo Processing</h3>
                    <p className="text-gray-600">Monitor and manage photo processing</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-2">User Management</h3>
                    <p className="text-gray-600">Manage user accounts and permissions</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <h3 className="text-xl font-semibold mb-2">System Settings</h3>
                    <p className="text-gray-600">Configure system settings and preferences</p>
                  </CardContent>
                </Card>
              </div>
            </div>
            <div className="mt-8">
              <Button
                 onClick={() => router.push('/')}
                variant="outline"
              >
                Back to Home
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>}
      <Button
        onClick={() => router.push('/')}
        variant="outline"
      >
        Back to Home
      </Button>
    </div>
  )
}