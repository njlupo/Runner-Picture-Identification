// frontend/src/app/api/search/route.js
import { NextResponse } from 'next/server'
import { PythonShell } from 'python-shell'
import path from 'path'
 
export async function POST(request) {
  try {
    const { firstName, lastName, team } = await request.json()

    if (!firstName && !lastName && !team) {
      return NextResponse.json(
        { error: 'At least one search criterion required' },
        { status: 400 }
      )
    }

    let options = {
      mode: 'text',
      pythonPath: 'python3',
      scriptPath: path.join(process.cwd(), '../'),
      args: [firstName || '', lastName || '', team || '']
    }

    const results = await new Promise((resolve, reject) => {
      PythonShell.run('athlete_lookup.py', options, function (err, results) {
        if (err) {
          console.error('Python script error:', err)
          reject(err)
        }
        try {
          const parsedResults = JSON.parse(results[0])
          resolve(parsedResults)
        } catch (parseError) {
          console.error('JSON parse error:', parseError)
          reject(parseError)
        }
      })
    })

    return NextResponse.json(results)

  } catch (error) {
    console.error('Search error:', error)
    return NextResponse.json(
      { error: 'Failed to search athletes' },
      { status: 500 }
    )
  }
}