import { useState, useEffect } from 'react';
import { FileSpreadsheet, FileText, Search, Check, X, Eye, Download, Trophy, Handshake } from 'lucide-react';
import { handleFileDownload } from '@/lib/downloadUtils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { adminAPI } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// ─── Constants ────────────────────────────────────────────────────────────────
const IC_CATEGORY_LABELS: Record<string, string> = {
    consultancy: '1. Consultancy Projects',
    'edp-cpd': '2. EDP/CPD Programmes',
    'executive-board': '3. Executive Board Membership',
    'industry-training': '4. Industry Training Attended',
    'patents-adopted': '5. Patents Adopted by Industry',
    'institute-collaboration': '6. Industry–Institute Collaboration',
    'industrial-visits': '7. Industrial Visits for Students',
    'student-project-guidance': '8. Student Project Guidance (Industry)',
    'phd-industry': '9. PhD Guidance for Industry Personnel',
};

const DEPT_GROUP_LABELS: Record<string, string> = {
    'Civil+Mech+Mechatronics': 'Civil, Mech & Mechatronics',
    'EEE+ECE': 'EEE & ECE',
    'CSE+IT+CSBS+CA+AMCS': 'CSE, IT, CSBS, CA & AMCS',
    'Science+Humanities': 'Science & Humanities',
    'Architecture': 'Architecture',
};

const ALL_DEPT_GROUPS = Object.keys(DEPT_GROUP_LABELS);

// ─── Admin Industry Collaboration Page ───────────────────────────────────────
const AdminIndustryCollaboration = () => {
    const [records, setRecords] = useState<any[]>([]);
    const [leaderboard, setLeaderboard] = useState<Record<string, any[]>>({});
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [deptFilter, setDeptFilter] = useState('all');
    const [viewRecord, setViewRecord] = useState<any>(null);
    const { toast } = useToast();
    const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
    const cleanBaseUrl = API_BASE_URL.replace('/api', '').replace(/\/$/, '');

    useEffect(() => { loadData(); }, []);

    const loadData = async () => {
        try {
            setLoading(true);
            const [recs, lb] = await Promise.all([
                adminAPI.getIndustryCollaborations(),
                adminAPI.getICLeaderboard(),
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
            await adminAPI.verifyIndustryCollaboration(id, status);
            toast({ title: `Entry ${status} successfully` });
            await loadData();
        } catch {
            toast({ title: 'Failed to update status', variant: 'destructive' });
        }
    };

    const filteredRecords = records.filter((r: any) => {
        const matchDept = deptFilter === 'all' || r.departmentGroup === deptFilter;
        const matchSearch =
            r.facultyId?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.category?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.details?.toLowerCase().includes(searchQuery.toLowerCase());
        return matchDept && matchSearch;
    });

    // ─── Leaderboard per group ────────────────────────────────────────────────
    const leaderboardByGroup = leaderboard;

    // ─── Excel Export ─────────────────────────────────────────────────────────
    const downloadExcel = () => {
        const ws = XLSX.utils.json_to_sheet(records.map((r: any, i) => ({
            'S.No': i + 1,
            'Faculty Name': r.facultyId?.name || 'N/A',
            'Department': r.facultyId?.department || 'N/A',
            'Department Group': DEPT_GROUP_LABELS[r.departmentGroup] || r.departmentGroup,
            'Category': IC_CATEGORY_LABELS[r.category] || r.category,
            'Sub Type': r.subType || '',
            'Details': r.details || '',
            'Points': r.points || 0,
            'Date': r.date ? new Date(r.date).toLocaleDateString() : 'N/A',
            'Status': r.status,
        })));
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'IC_Collaborations');
        XLSX.writeFile(wb, 'Industry_Collaboration_Awards_TCE.xlsx');
    };

    // ─── PDF Export ───────────────────────────────────────────────────────────
    const downloadPDF = () => {
        const doc = new jsPDF();
        doc.setFontSize(14);
        doc.text('Industry Collaboration Awards – TCE (Jun 2025 – May 2026)', 14, 18);
        doc.setFontSize(9);
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, 14, 26);
        autoTable(doc, {
            startY: 32,
            head: [['S.No', 'Faculty', 'Dept Group', 'Category', 'Points', 'Date', 'Status']],
            body: records.map((r: any, i) => [
                i + 1,
                r.facultyId?.name || 'N/A',
                DEPT_GROUP_LABELS[r.departmentGroup] || r.departmentGroup || 'N/A',
                IC_CATEGORY_LABELS[r.category] || r.category,
                r.points || 0,
                r.date ? new Date(r.date).toLocaleDateString() : 'N/A',
                r.status,
            ]),
            theme: 'grid',
            headStyles: { fillColor: [16, 185, 129] },
            styles: { fontSize: 7 },
        });
        doc.save('Industry_Collaboration_Awards_TCE.pdf');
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

    const renderMetadata = (record: any) => {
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
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
                        <Handshake className="h-8 w-8 text-emerald-600" />
                        Industry Collaboration Awards
                    </h1>
                    <p className="text-muted-foreground">Submit and verify institute–industry collaboration achievements | Period: June 2025 – May 2026</p>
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
            {Object.keys(leaderboardByGroup).length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Trophy className="h-5 w-5 text-yellow-500" />
                            Award Leaderboard — Top Faculty per Department Group
                        </CardTitle>
                        <CardDescription>Based on total verified collaboration points (June 2025 – May 2026)</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {ALL_DEPT_GROUPS.filter(g => leaderboardByGroup[g]).map(group => (
                                <div key={group} className="border rounded-lg p-4 bg-gradient-to-br from-emerald-50 to-teal-50">
                                    <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wide mb-3">
                                        {DEPT_GROUP_LABELS[group]}
                                    </p>
                                    <div className="space-y-2">
                                        {leaderboardByGroup[group].slice(0, 5).map((entry: any, idx: number) => (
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
                                                <Badge className="bg-emerald-100 text-emerald-800">{entry.totalPoints} pts</Badge>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* ─── Records Table ─── */}
            <Card>
                <CardHeader>
                    <CardTitle>Industry Collaboration Records</CardTitle>
                    <CardDescription>Review and verify faculty industry collaboration submissions</CardDescription>
                </CardHeader>
                <CardContent>
                    {/* Filters */}
                    <div className="flex flex-col sm:flex-row gap-3 mb-4">
                        <div className="relative max-w-sm flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by faculty, category, or details..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="pl-9"
                            />
                        </div>
                        <Select value={deptFilter} onValueChange={setDeptFilter}>
                            <SelectTrigger className="w-[220px]">
                                <SelectValue placeholder="Filter by Department Group" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Department Groups</SelectItem>
                                {ALL_DEPT_GROUPS.map(g => (
                                    <SelectItem key={g} value={g}>{DEPT_GROUP_LABELS[g]}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {loading ? (
                        <div className="text-center py-8">Loading...</div>
                    ) : filteredRecords.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">No records found</div>
                    ) : (
                        <div className="rounded-md border overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50px]">S.No</TableHead>
                                        <TableHead>Faculty</TableHead>
                                        <TableHead>Dept Group</TableHead>
                                        <TableHead>Category</TableHead>
                                        <TableHead>Details</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Points</TableHead>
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
                                            <TableCell>
                                                <Badge variant="outline" className="text-xs whitespace-nowrap">
                                                    {DEPT_GROUP_LABELS[record.departmentGroup] || record.departmentGroup}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="text-xs whitespace-nowrap">
                                                    {IC_CATEGORY_LABELS[record.category] || record.category}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="max-w-[160px] truncate text-sm" title={record.details}>
                                                {record.details || '—'}
                                            </TableCell>
                                            <TableCell className="text-sm">{record.date ? new Date(record.date).toLocaleDateString() : 'N/A'}</TableCell>
                                            <TableCell>
                                                <Badge className="bg-emerald-100 text-emerald-800">{record.points || 0} pts</Badge>
                                            </TableCell>
                                            <TableCell>{getStatusBadge(record.status)}</TableCell>
                                            <TableCell>
                                                <div className="flex gap-1 flex-wrap">
                                                    {/* View details */}
                                                    <Button size="sm" variant="outline" onClick={() => setViewRecord(record)} title="View Details">
                                                        <Handshake className="h-4 w-4" />
                                                    </Button>
                                                    {/* View proof */}
                                                    {record.proofDocument && (
                                                        <>
                                                            <Button size="sm" variant="outline"
                                                                onClick={() => window.open(`${cleanBaseUrl}${record.proofDocument}`, '_blank')}
                                                                title="View Proof">
                                                                <Eye className="h-4 w-4" />
                                                            </Button>
                                                            <Button size="sm" variant="outline"
                                                                onClick={() => handleFileDownload(record.proofDocument, `IC_Proof_${record.category}`)}
                                                                title="Download Proof">
                                                                <Download className="h-4 w-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                    {/* Verify / Reject */}
                                                    {record.status === 'pending' && (
                                                        <>
                                                            <Button size="sm" variant="outline"
                                                                onClick={() => handleVerify(record._id || record.id, 'verified')}
                                                                title="Verify">
                                                                <Check className="h-4 w-4 text-green-600" />
                                                            </Button>
                                                            <Button size="sm" variant="outline"
                                                                onClick={() => handleVerify(record._id || record.id, 'rejected')}
                                                                title="Reject">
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

            {/* ─── Detail View Dialog ─── */}
            <Dialog open={!!viewRecord} onOpenChange={() => setViewRecord(null)}>
                {viewRecord && (
                    <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <Handshake className="h-5 w-5 text-emerald-600" />
                                {IC_CATEGORY_LABELS[viewRecord.category] || viewRecord.category}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div><span className="text-muted-foreground">Faculty:</span> <strong>{viewRecord.facultyId?.name}</strong></div>
                                <div><span className="text-muted-foreground">Department:</span> <strong>{viewRecord.facultyId?.department || '—'}</strong></div>
                                <div><span className="text-muted-foreground">Dept Group:</span> <strong>{DEPT_GROUP_LABELS[viewRecord.departmentGroup] || viewRecord.departmentGroup}</strong></div>
                                <div><span className="text-muted-foreground">Sub Type:</span> <strong>{viewRecord.subType || '—'}</strong></div>
                                <div>
                                    <span className="text-muted-foreground">Points:</span>{' '}
                                    <Badge className="bg-emerald-100 text-emerald-800">{viewRecord.points || 0} pts</Badge>
                                </div>
                                <div><span className="text-muted-foreground">Status:</span> {getStatusBadge(viewRecord.status)}</div>
                                <div><span className="text-muted-foreground">Date:</span> <strong>{viewRecord.date ? new Date(viewRecord.date).toLocaleDateString() : 'N/A'}</strong></div>
                                {viewRecord.details && (
                                    <div className="col-span-2"><span className="text-muted-foreground">Details:</span> <strong>{viewRecord.details}</strong></div>
                                )}
                            </div>

                            <div className="border-t pt-3">
                                <p className="text-sm font-semibold mb-2">Category-Specific Details:</p>
                                {renderMetadata(viewRecord)}
                            </div>

                            {/* Documents */}
                            <div className="flex flex-wrap gap-2 border-t pt-3">
                                {viewRecord.proofDocument && (
                                    <>
                                        <Button variant="outline" size="sm"
                                            onClick={() => window.open(`${cleanBaseUrl}${viewRecord.proofDocument}`, '_blank')}>
                                            <Eye className="mr-2 h-4 w-4" />View Proof
                                        </Button>
                                        <Button variant="outline" size="sm"
                                            onClick={() => handleFileDownload(viewRecord.proofDocument, `IC_Proof_${viewRecord.category}`)}>
                                            <Download className="mr-2 h-4 w-4" />Download Proof
                                        </Button>
                                    </>
                                )}
                                {viewRecord.writeupDocument && (
                                    <>
                                        <Button variant="outline" size="sm"
                                            onClick={() => window.open(`${cleanBaseUrl}${viewRecord.writeupDocument}`, '_blank')}>
                                            <Eye className="mr-2 h-4 w-4" />View Write-up
                                        </Button>
                                        <Button variant="outline" size="sm"
                                            onClick={() => handleFileDownload(viewRecord.writeupDocument, `IC_Writeup_${viewRecord.category}`)}>
                                            <Download className="mr-2 h-4 w-4" />Download Write-up
                                        </Button>
                                    </>
                                )}
                            </div>

                            {/* Verify / Reject actions in dialog */}
                            {viewRecord.status === 'pending' && (
                                <div className="flex gap-3 border-t pt-3">
                                    <Button
                                        className="flex-1 bg-green-600 hover:bg-green-700"
                                        onClick={async () => {
                                            await handleVerify(viewRecord._id || viewRecord.id, 'verified');
                                            setViewRecord(null);
                                        }}>
                                        <Check className="mr-2 h-4 w-4" />Verify Entry
                                    </Button>
                                    <Button variant="destructive" className="flex-1"
                                        onClick={async () => {
                                            await handleVerify(viewRecord._id || viewRecord.id, 'rejected');
                                            setViewRecord(null);
                                        }}>
                                        <X className="mr-2 h-4 w-4" />Reject Entry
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

export default AdminIndustryCollaboration;
