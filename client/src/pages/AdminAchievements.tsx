import { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, Search, Check, X, Award, Eye, Download, Trophy } from 'lucide-react';
import { handleFileDownload } from '@/lib/downloadUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { adminAPI } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const CATEGORY_LABELS: Record<string, string> = {
  'tce-online-courses': '1. TCE Online Courses',
  'industry-supported-course': '2. Industry Supported Course',
  'collaborative-teaching': '3. Collaborative Teaching',
  'student-feedback': '4. Student Feedback',
  'fast-slow-learners': '5. Fast/Slow Learners',
  'patents-granted': '6. Patents Granted',
  'patents-published': '7. Patents Published',
  'conference-publications': '8. Conference Publications',
  'book-publication': '9. Book Publication',
  'book-chapter-editor': '10. Book Chapter/Editor',
  'journal-editor': '11. Journal Editor',
  'rd-funding': '12. R&D Funding',
  'non-rd-funding': '13. Non-R&D Funding',
  'phd-awarded': '14. Ph.D. Awarded',
  'phd-guided': '15. Ph.D. Guided',
  'international-conference-organized': '16. Intl. Conference Organized',
  'national-conference-organized': '17. National Conference Organized',
  'fdp-workshop': '18. FDP / Workshop',
};

const DEPT_GROUP_LABELS: Record<string, string> = {
  'Civil+Mech+Mechatronics': 'Civil, Mech & Mechatronics',
  'EEE+ECE': 'EEE & ECE',
  'CSE+IT+CSBS+CA+AMCS': 'CSE, IT, CSBS, CA & AMCS',
  'Science+Humanities': 'Science & Humanities',
  'Architecture': 'Architecture',
};

const ALL_DEPT_GROUPS = Object.keys(DEPT_GROUP_LABELS);

const AdminAchievements = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [records, setRecords] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [viewRecord, setViewRecord] = useState<any>(null);
  const { toast } = useToast();
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
  const cleanBaseUrl = API_BASE_URL.replace('/api', '').replace(/\/$/, '');

  useEffect(() => { loadRecords(); }, []);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const [recs, lb] = await Promise.all([
        adminAPI.getAchievements(),
        adminAPI.getAchievementLeaderboard(),
      ]);
      setRecords(recs || []);
      setLeaderboard(lb || {});
    } catch {
      toast({ title: 'Failed to load records', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (id: string, status: 'verified' | 'rejected') => {
    try {
      await adminAPI.verifyAchievement(id, status);
      toast({ title: `Achievement ${status} successfully` });
      await loadRecords();
    } catch {
      toast({ title: 'Failed to update status', variant: 'destructive' });
    }
  };

  const filteredRecords = records.filter((r: any) =>
    r.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.facultyId?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.category?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const downloadExcel = () => {
    const ws = XLSX.utils.json_to_sheet(records.map((r: any, i) => ({
      'S.No': i + 1,
      'Faculty Name': r.facultyId?.name || 'N/A',
      'Department': r.facultyId?.department || 'N/A',
      'Title': r.title,
      'Category': CATEGORY_LABELS[r.category] || r.category,
      'Sub Type': r.subType || '',
      'Points': r.points || 0,
      'Co-Claimants': (r.coClaimants || []).join(', ') || 'None',
      'Issuer': r.issuer || 'N/A',
      'Date': r.date ? new Date(r.date).toLocaleDateString() : 'N/A',
      'Status': r.status,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Achievements');
    XLSX.writeFile(wb, 'Faculty_Achievements_TCE.xlsx');
  };

  const downloadPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Faculty Achievements – TCE (Jun 2025 – May 2026)', 14, 18);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 26);
    autoTable(doc, {
      startY: 32,
      head: [['S.No', 'Faculty', 'Category', 'Points', 'Date', 'Status']],
      body: records.map((r: any, i) => [
        i + 1,
        r.facultyId?.name || 'N/A',
        CATEGORY_LABELS[r.category] || r.category,
        r.points || 0,
        r.date ? new Date(r.date).toLocaleDateString() : 'N/A',
        r.status,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246] },
      styles: { fontSize: 8 },
    });
    doc.save('Faculty_Achievements_TCE.pdf');
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, any> = {
      pending: { variant: 'secondary', label: 'Pending' },
      verified: { variant: 'default', label: 'Verified' },
      rejected: { variant: 'destructive', label: 'Rejected' },
    };
    const cfg = map[status] || map.pending;
    return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
  };

  const renderMetadataDetails = (record: any) => {
    const m = record.categoryMetadata || {};
    const entries = Object.entries(m).filter(([, v]) => v !== '' && v !== null && v !== undefined && v !== false);
    if (!entries.length) return <p className="text-sm text-muted-foreground">No additional details.</p>;
    return (
      <div className="grid grid-cols-2 gap-2 text-sm">
        {entries.map(([k, v]) => (
          <div key={k}>
            <span className="text-muted-foreground">{k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())}: </span>
            <span className="font-medium">{String(v)}</span>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Faculty Achievements</h1>
          <p className="text-muted-foreground">Award Period: June 2025 – May 2026 | Verify faculty achievement submissions</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadExcel}>
            <FileSpreadsheet className="mr-2 h-4 w-4" />Export Excel
          </Button>
          <Button variant="outline" onClick={downloadPDF}>
            <FileText className="mr-2 h-4 w-4" />Export PDF
          </Button>
        </div>
      </div>

      {/* ─── Leaderboard ─── */}
      {Object.keys(leaderboard).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              Achievement Leaderboard — Top Faculty per Department Group
            </CardTitle>
            <CardDescription>Based on total verified achievement points (June 2025 – May 2026)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {ALL_DEPT_GROUPS.filter(g => leaderboard[g]).map(group => (
                <div key={group} className="border rounded-lg p-4 bg-gradient-to-br from-blue-50 to-indigo-50">
                  <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-3">
                    {DEPT_GROUP_LABELS[group]}
                  </p>
                  <div className="space-y-2">
                    {leaderboard[group].slice(0, 5).map((entry: any, idx: number) => (
                      <div key={entry.facultyId} className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-bold w-5 ${idx === 0 ? 'text-yellow-500' : idx === 1 ? 'text-gray-400' : idx === 2 ? 'text-amber-600' : 'text-muted-foreground'}`}>
                            #{idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-medium">{entry.facultyName}</p>
                            <p className="text-xs text-muted-foreground">{entry.department}</p>
                          </div>
                        </div>
                        <Badge className="bg-blue-100 text-blue-800">{entry.totalPoints} pts</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Achievement Records</CardTitle>
          <CardDescription>Review and verify faculty achievement submissions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by faculty, title, or category..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8">Loading...</div>
          ) : filteredRecords.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">No achievements found</div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">S.No</TableHead>
                    <TableHead>Faculty</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredRecords.map((record: any, index) => (
                    <TableRow key={record._id || record.id}>
                      <TableCell className="font-medium text-muted-foreground">{index + 1}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{record.facultyId?.name || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground">{record.facultyId?.department || ''}</p>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[180px] truncate" title={record.title}>{record.title}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs whitespace-nowrap">
                          {CATEGORY_LABELS[record.category] || record.category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className="bg-green-100 text-green-800">{record.points || 0} pts</Badge>
                      </TableCell>
                      <TableCell>{record.date ? new Date(record.date).toLocaleDateString() : 'N/A'}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="sm" variant="outline" onClick={() => setViewRecord(record)} title="View Details">
                            <Award className="h-4 w-4" />
                          </Button>
                          {record.certificate && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => window.open(`${cleanBaseUrl}${record.certificate}`, '_blank')} title="View Proof">
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleFileDownload(record.certificate, `Achievement_${record.title?.replace(/\s+/g, '_')}`)} title="Download">
                                <Download className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {record.status === 'pending' && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => handleVerify(record._id || record.id, 'verified')} title="Verify">
                                <Check className="h-4 w-4 text-green-600" />
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => handleVerify(record._id || record.id, 'rejected')} title="Reject">
                                <X className="h-4 w-4 text-red-600" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail View Dialog */}
      <Dialog open={!!viewRecord} onOpenChange={() => setViewRecord(null)}>
        {viewRecord && (
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                {viewRecord.title}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">Faculty:</span> <strong>{viewRecord.facultyId?.name}</strong></div>
                <div><span className="text-muted-foreground">Category:</span> <strong>{CATEGORY_LABELS[viewRecord.category] || viewRecord.category}</strong></div>
                <div><span className="text-muted-foreground">Points:</span> <Badge className="bg-green-100 text-green-800">{viewRecord.points || 0} pts</Badge></div>
                <div><span className="text-muted-foreground">Status:</span> {getStatusBadge(viewRecord.status)}</div>
                <div><span className="text-muted-foreground">Date:</span> <strong>{viewRecord.date ? new Date(viewRecord.date).toLocaleDateString() : 'N/A'}</strong></div>
                <div><span className="text-muted-foreground">Sub Type:</span> <strong>{viewRecord.subType || '—'}</strong></div>
                {viewRecord.coClaimants?.length > 0 && (
                  <div className="col-span-2"><span className="text-muted-foreground">Co-Claimants:</span> <strong>{viewRecord.coClaimants.join(', ')}</strong></div>
                )}
                {viewRecord.issuer && <div className="col-span-2"><span className="text-muted-foreground">Issuer:</span> <strong>{viewRecord.issuer}</strong></div>}
                {viewRecord.description && <div className="col-span-2"><span className="text-muted-foreground">Description:</span> <strong>{viewRecord.description}</strong></div>}
              </div>
              <div className="border-t pt-3">
                <p className="text-sm font-semibold mb-2">Category-Specific Details:</p>
                {renderMetadataDetails(viewRecord)}
              </div>
              {viewRecord.certificate && (
                <div className="flex gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => window.open(`${cleanBaseUrl}${viewRecord.certificate}`, '_blank')}>
                    <Eye className="mr-2 h-4 w-4" />View Proof
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleFileDownload(viewRecord.certificate, `Achievement_${viewRecord.title?.replace(/\s+/g, '_')}`)}>
                    <Download className="mr-2 h-4 w-4" />Download Proof
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
};

export default AdminAchievements;
