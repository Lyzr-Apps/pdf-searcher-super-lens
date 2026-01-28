'use client'

import { useState, useRef, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import {
  Search,
  Upload,
  X,
  FileText,
  Loader2,
  ChevronDown,
  ChevronUp,
  File,
  Trash2,
  BookOpen,
} from 'lucide-react'
import { callAIAgent } from '@/lib/aiAgent'
import { useRAGKnowledgeBase, uploadAndTrainDocument, deleteDocuments } from '@/lib/ragKnowledgeBase'
import { cn } from '@/lib/utils'

// Constants
const AGENT_ID = '697a41f10a1145d842b05bdf'
const RAG_ID = '697a41dd115a3970d17437be'

// Types based on actual agent response
interface Source {
  document_name: string
  page_number: number
  excerpt: string
}

interface AgentResult {
  answer: string
  sources: Source[]
  follow_up_questions: string[]
}

interface SearchResponse {
  status: 'success' | 'error'
  result: AgentResult
  message?: string
}

// Header Component
function Header({ onManageDocuments }: { onManageDocuments: () => void }) {
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-blue-600" />
          <h1 className="text-xl font-semibold text-gray-900">Knowledge Search</h1>
        </div>
        <Button onClick={onManageDocuments} variant="outline" className="gap-2">
          <Upload className="w-4 h-4" />
          Manage Documents
        </Button>
      </div>
    </header>
  )
}

// Search Input Component
function SearchInput({
  query,
  onQueryChange,
  onSearch,
  loading,
}: {
  query: string
  onQueryChange: (value: string) => void
  onSearch: () => void
  loading: boolean
}) {
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      onSearch()
    }
  }

  return (
    <div className="w-full max-w-3xl">
      <div className="relative">
        <Input
          type="text"
          placeholder="Ask anything about your documents..."
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={loading}
          className="h-14 pr-24 text-base border-gray-300 focus:border-blue-500 focus:ring-blue-500"
        />
        <Button
          onClick={onSearch}
          disabled={loading || !query.trim()}
          className="absolute right-2 top-2 gap-2 bg-blue-600 hover:bg-blue-700"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Searching
            </>
          ) : (
            <>
              <Search className="w-4 h-4" />
              Search
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

// Answer Card Component
function AnswerCard({ answer }: { answer: string }) {
  return (
    <Card className="border-gray-200">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-gray-900">Answer</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{answer}</p>
      </CardContent>
    </Card>
  )
}

// Sources Panel Component
function SourcesPanel({ sources }: { sources: Source[] }) {
  const [expanded, setExpanded] = useState(true)

  if (!sources || sources.length === 0) {
    return null
  }

  return (
    <Card className="border-gray-200">
      <CardHeader
        className="cursor-pointer hover:bg-gray-50 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-gray-900">
            Sources ({sources.length})
          </CardTitle>
          {expanded ? (
            <ChevronUp className="w-5 h-5 text-gray-500" />
          ) : (
            <ChevronDown className="w-5 h-5 text-gray-500" />
          )}
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="space-y-3">
          {sources.map((source, index) => (
            <div
              key={index}
              className="p-4 bg-gray-50 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-start gap-3">
                <FileText className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {source.document_name}
                    </p>
                    <Badge variant="secondary" className="text-xs">
                      Page {source.page_number}
                    </Badge>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-3">{source.excerpt}</p>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      )}
    </Card>
  )
}

// Follow-up Questions Component
function FollowUpQuestions({
  questions,
  onQuestionClick,
}: {
  questions: string[]
  onQuestionClick: (question: string) => void
}) {
  if (!questions || questions.length === 0) {
    return null
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-gray-700">Follow-up questions</h3>
      <div className="flex flex-wrap gap-2">
        {questions.map((question, index) => (
          <button
            key={index}
            onClick={() => onQuestionClick(question)}
            className="px-4 py-2 bg-white border border-gray-300 rounded-full text-sm text-gray-700 hover:bg-gray-50 hover:border-gray-400 transition-colors"
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  )
}

// Empty State Component
function EmptyState() {
  return (
    <div className="text-center py-16">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-blue-100 mb-4">
        <Search className="w-8 h-8 text-blue-600" />
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-2">Search your knowledge base</h2>
      <p className="text-gray-600 max-w-md mx-auto">
        Ask questions about your documents and get instant answers with citations from your
        knowledge base.
      </p>
    </div>
  )
}

// Document Management Sidebar Component
function DocumentSidebar({
  isOpen,
  onClose,
  ragId,
}: {
  isOpen: boolean
  onClose: () => void
  ragId: string
}) {
  const { documents, loading, error, fetchDocuments, uploadDocument, removeDocuments } =
    useRAGKnowledgeBase()
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      fetchDocuments(ragId)
    }
  }, [isOpen, ragId])

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return

    const file = files[0]

    // Validate file type
    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
    if (!validTypes.includes(file.type)) {
      setUploadError('Unsupported file type. Please upload PDF, DOCX, or TXT files.')
      return
    }

    setUploading(true)
    setUploadError(null)

    try {
      const result = await uploadAndTrainDocument(ragId, file)
      if (result.success) {
        await fetchDocuments(ragId)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      } else {
        setUploadError(result.error || 'Failed to upload document')
      }
    } catch (err) {
      setUploadError('Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (fileName: string) => {
    if (!confirm(`Delete ${fileName}?`)) return

    const result = await removeDocuments(ragId, [fileName])
    if (!result.success) {
      alert(result.error || 'Failed to delete document')
    }
  }

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files)
    }
  }

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Sidebar */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Manage Documents</h2>
          <Button onClick={onClose} variant="ghost" size="icon">
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <ScrollArea className="flex-1 p-6">
          <div className="space-y-6">
            {/* Upload Zone */}
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Upload Document</h3>
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                className={cn(
                  'border-2 border-dashed rounded-lg p-8 text-center transition-colors',
                  dragActive
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-gray-400'
                )}
              >
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-sm text-gray-600 mb-2">
                  Drag and drop a file here, or click to browse
                </p>
                <p className="text-xs text-gray-500 mb-4">Supported: PDF, DOCX, TXT</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  onChange={(e) => handleFileUpload(e.target.files)}
                  disabled={uploading}
                  className="hidden"
                  id="file-upload"
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  variant="outline"
                  className="gap-2"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Choose File
                    </>
                  )}
                </Button>
              </div>
              {uploadError && (
                <p className="text-sm text-red-600 mt-2">{uploadError}</p>
              )}
            </div>

            <Separator />

            {/* Documents List */}
            <div>
              <h3 className="text-sm font-medium text-gray-900 mb-3">Documents</h3>
              {loading && !documents ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
                </div>
              ) : error ? (
                <p className="text-sm text-red-600">{error}</p>
              ) : !documents || documents.length === 0 ? (
                <div className="text-center py-8">
                  <File className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No documents uploaded yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg border border-gray-200 hover:border-gray-300 transition-colors"
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-900 truncate">
                            {doc.fileName}
                          </p>
                          {doc.status && (
                            <p className="text-xs text-gray-500 capitalize">{doc.status}</p>
                          )}
                        </div>
                      </div>
                      <Button
                        onClick={() => handleDelete(doc.fileName)}
                        variant="ghost"
                        size="icon"
                        className="flex-shrink-0 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </ScrollArea>
      </div>
    </>
  )
}

// Main Page Component
export default function Home() {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [response, setResponse] = useState<SearchResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleSearch = async () => {
    if (!query.trim()) return

    setSearching(true)
    setError(null)

    try {
      const result = await callAIAgent(query, AGENT_ID)

      if (result.success && result.response.status === 'success') {
        setResponse(result.response as SearchResponse)
      } else {
        setError(result.response.message || result.error || 'Search failed')
      }
    } catch (err) {
      setError('An error occurred while searching. Please try again.')
    } finally {
      setSearching(false)
    }
  }

  const handleFollowUpClick = (question: string) => {
    setQuery(question)
    // Auto-search when clicking follow-up question
    setTimeout(() => {
      setQuery(question)
      handleSearch()
    }, 100)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header onManageDocuments={() => setSidebarOpen(true)} />

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* Search Section */}
        <div className="mb-12 flex flex-col items-center">
          <SearchInput
            query={query}
            onQueryChange={setQuery}
            onSearch={handleSearch}
            loading={searching}
          />
        </div>

        {/* Results Section */}
        {searching ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        ) : error ? (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6">
              <p className="text-red-800">{error}</p>
            </CardContent>
          </Card>
        ) : response?.result ? (
          <div className="space-y-6">
            {/* Answer */}
            <AnswerCard answer={response.result.answer} />

            {/* Sources */}
            <SourcesPanel sources={response.result.sources} />

            {/* Follow-up Questions */}
            <FollowUpQuestions
              questions={response.result.follow_up_questions}
              onQuestionClick={handleFollowUpClick}
            />
          </div>
        ) : (
          <EmptyState />
        )}
      </main>

      {/* Document Management Sidebar */}
      <DocumentSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} ragId={RAG_ID} />
    </div>
  )
}
