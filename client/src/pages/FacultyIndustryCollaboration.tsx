import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Eye, CheckCircle, XCircle, Clock, Download, FileText, Handshake } from 'lucide-react';
import { handleFileDownload } from '@/lib/downloadUtils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { facultyAPI } from '@/lib/api';

// ─── Category Definitions ────────────────────────────────────────────────────
const IC_CATEGORIES = [
    { value: 'consultancy', label: '1. Consultancy Projects' },
    { value: 'edp-cpd', label: '2. EDP/CPD Programmes for Industry' },
    { value: 'executive-board', label: '3. Executive Board Membership in Industry' },
    { value: 'industry-training', label: '4. Industry Training Attended by Faculty' },
    { value: 'patents-adopted', label: '5. Patents Adopted by Industry' },
    { value: 'institute-collaboration', label: '6. Industry–Institute Collaboration Programmes' },
    { value: 'industrial-visits', label: '7. Industrial Visits for Students' },
    { value: 'student-project-guidance', label: '8. Student Project Guidance with Industry' },
    { value: 'phd-industry', label: '9. PhD Guidance for Industry Personnel' },
];

const DEPT_GROUPS = [
    { value: 'Civil+Mech+Mechatronics', label: 'Civil, Mechanical & Mechatronics' },
    { value: 'EEE+ECE', label: 'EEE & ECE' },
    { value: 'CSE+IT+CSBS+CA+AMCS', label: 'CSE, IT, CSBS, CA & AMCS' },
    { value: 'Science+Humanities', label: 'Science & Humanities' },
    { value: 'Architecture', label: 'Architecture' },
];

// ─── Points Calculation ──────────────────────────────────────────────────────
const calcICPoints = (category: string, subType: string): number => {
    switch (category) {
        case 'consultancy':
            if (subType === 'above-1lakh') return 10;
            if (subType === '50k-1lakh') return 5;
            if (subType === '20k-50k') return 2;
            return 0;
        case 'edp-cpd':
            return subType === 'more-than-1day' ? 3 : subType === '1-day' ? 1 : 0;
        case 'executive-board': return 2;
        case 'industry-training':
            return subType === 'more-than-1week' ? 2 : subType === 'upto-1week' ? 1 : 0;
        case 'patents-adopted': return 25;
        case 'institute-collaboration': return 1;
        case 'industrial-visits':
            return subType === 'more-than-1day' ? 2 : subType === '1-day' ? 1 : 0;
        case 'student-project-guidance': return 1;
        case 'phd-industry': return 3;
        default: return 0;
    }
};

// ─── Sub-Type Options ────────────────────────────────────────────────────────
const getSubTypeOptions = (category: string) => {
    switch (category) {
        case 'consultancy':
            return [
                { value: 'above-1lakh', label: '≥ Rs. 1 Lakh (10 pts)' },
                { value: '50k-1lakh', label: '≥ Rs. 50,000 & < Rs. 1 Lakh (5 pts)' },
                { value: '20k-50k', label: '≥ Rs. 20,000 & < Rs. 50,000 (2 pts)' },
            ];
        case 'edp-cpd':
            return [
                { value: 'more-than-1day', label: '> 1 Day (3 pts)' },
                { value: '1-day', label: '1 Day (1 pt)' },
            ];
        case 'industry-training':
            return [
                { value: 'more-than-1week', label: '> 1 Week (2 pts)' },
                { value: 'upto-1week', label: '≤ 1 Week, Min 1 Day (1 pt)' },
            ];
        case 'industrial-visits':
            return [
                { value: 'more-than-1day', label: '> 1 Day (2 pts)' },
                { value: '1-day', label: '1 Day (1 pt)' },
            ];
        default:
            return [];
    }
};

const AWARD_START = new Date('2025-06-01');
const AWARD_END = new Date('2026-05-31T23:59:59');
const isInPeriod = (dateStr: string) => {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    return d >= AWARD_START && d <= AWARD_END;
};

const getCategoryLabel = (val: string) => IC_CATEGORIES.find(c => c.value === val)?.label || val;

// ─── Category-Specific Fields ────────────────────────────────────────────────
const ICCategoryFields = ({ category, metadata, setMetadata }: {
    category: string;
    metadata: any;
    setMetadata: (m: any) => void;
}) => {
    const upd = (k: string, v: any) => setMetadata({ ...metadata, [k]: v });

    switch (category) {
        case 'consultancy':
            return (
                <div className="space-y-3">
                    <div><Label>Name of Members Involved</Label>
                        <Input value={metadata.membersInvolved || ''} onChange={e => upd('membersInvolved', e.target.value)} /></div>
                    <div><Label>Details of Consultancy Services *</Label>
                        <Textarea value={metadata.serviceDetails || ''} onChange={e => upd('serviceDetails', e.target.value)} rows={2} required /></div>
                    <div><Label>Industry Name</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                    <div className="grid grid-cols-2 gap-3">
                        <div><Label>Amount (Rs.) *</Label>
                            <Input type="number" value={metadata.amount || ''} onChange={e => upd('amount', e.target.value)} required /></div>
                        <div><Label>Date of Receipt</Label>
                            <Input type="date" value={metadata.receiptDate || ''} onChange={e => upd('receiptDate', e.target.value)} /></div>
                    </div>
                    <div><Label>Period</Label>
                        <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} /></div>
                </div>
            );
        case 'edp-cpd':
            return (
                <div className="space-y-3">
                    <div><Label>Details of EDP/CPD Programme *</Label>
                        <Textarea value={metadata.programmeDetails || ''} onChange={e => upd('programmeDetails', e.target.value)} rows={2} required /></div>
                    <div><Label>Venue</Label>
                        <Input value={metadata.venue || ''} onChange={e => upd('venue', e.target.value)} /></div>
                    <div><Label>Period and Date</Label>
                        <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} /></div>
                </div>
            );
        case 'executive-board':
            return (
                <div className="space-y-3">
                    <div><Label>Details of Membership *</Label>
                        <Textarea value={metadata.membershipDetails || ''} onChange={e => upd('membershipDetails', e.target.value)} rows={2} required /></div>
                    <div><Label>Board/Industry Name</Label>
                        <Input value={metadata.boardName || ''} onChange={e => upd('boardName', e.target.value)} /></div>
                    <div><Label>Period</Label>
                        <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} /></div>
                </div>
            );
        case 'industry-training':
            return (
                <div className="space-y-3">
                    <div><Label>Name of Industry Training *</Label>
                        <Input value={metadata.trainingName || ''} onChange={e => upd('trainingName', e.target.value)} required /></div>
                    <div><Label>Industry Name</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                    <div><Label>Duration</Label>
                        <Input value={metadata.duration || ''} onChange={e => upd('duration', e.target.value)} /></div>
                    <div><Label>Outcome</Label>
                        <Textarea value={metadata.outcome || ''} onChange={e => upd('outcome', e.target.value)} rows={2} /></div>
                </div>
            );
        case 'patents-adopted':
            return (
                <div className="space-y-3">
                    <div><Label>Name of Patent *</Label>
                        <Input value={metadata.patentName || ''} onChange={e => upd('patentName', e.target.value)} required /></div>
                    <div><Label>Name of Industry</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                </div>
            );
        case 'institute-collaboration':
            return (
                <div className="space-y-3">
                    <div><Label>Name of Programme *</Label>
                        <Input value={metadata.programmeName || ''} onChange={e => upd('programmeName', e.target.value)} required /></div>
                    <div><Label>Name of Industry</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                    <div><Label>Student Details</Label>
                        <Input value={metadata.studentDetails || ''} onChange={e => upd('studentDetails', e.target.value)} /></div>
                </div>
            );
        case 'industrial-visits':
            return (
                <div className="space-y-3">
                    <div className="bg-amber-50 border border-amber-200 rounded p-2 text-sm text-amber-800">
                        ⚠ A 1-page write-up of relevance to PO is mandatory (upload below).
                    </div>
                    <div><Label>Year of Study</Label>
                        <Input value={metadata.yearOfStudy || ''} onChange={e => upd('yearOfStudy', e.target.value)} placeholder="e.g. III Year, B.E. ECE" /></div>
                    <div><Label>Name of Industry</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                    <div><Label>Student Details</Label>
                        <Input value={metadata.studentDetails || ''} onChange={e => upd('studentDetails', e.target.value)} /></div>
                    <div><Label>Industrial Visit Details</Label>
                        <Textarea value={metadata.visitDetails || ''} onChange={e => upd('visitDetails', e.target.value)} rows={2} /></div>
                </div>
            );
        case 'student-project-guidance':
            return (
                <div className="space-y-3">
                    <div className="bg-amber-50 border border-amber-200 rounded p-2 text-sm text-amber-800">
                        ⚠ Min 2 weeks, NOT part of curriculum. A 1-page write-up is mandatory (upload below).
                    </div>
                    <div><Label>Students Batch Details</Label>
                        <Input value={metadata.batchDetails || ''} onChange={e => upd('batchDetails', e.target.value)} /></div>
                    <div><Label>Name of Industry</Label>
                        <Input value={metadata.industryName || ''} onChange={e => upd('industryName', e.target.value)} /></div>
                    <div><Label>Period</Label>
                        <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} /></div>
                </div>
            );
        case 'phd-industry':
            return (
                <div className="space-y-3">
                    <div><Label>Name of Candidate *</Label>
                        <Input value={metadata.candidateName || ''} onChange={e => upd('candidateName', e.target.value)} required /></div>
                    <div><Label>Title of Thesis</Label>
                        <Input value={metadata.thesisTitle || ''} onChange={e => upd('thesisTitle', e.target.value)} /></div>
                    <div><Label>Date of Viva-Voce</Label>
                        <Input type="date" value={metadata.vivaDate || ''} onChange={e => upd('vivaDate', e.target.value)} /></div>
                </div>
            );
        default:
            return null;
    }
};

// ─── Main Component ──────────────────────────────────────────────────────────
const FacultyIndustryCollaboration = () => {
    const { user } = useAuth();
    const { toast } = useToast();
    const [records, setRecords] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingRecord, setEditingRecord] = useState<any>(null);

    const [category, setCategory] = useState('');
    const [subType, setSubType] = useState('');
    const [departmentGroup, setDepartmentGroup] = useState('');
    const [metadata, setMetadata] = useState<any>({});
    const [details, setDetails] = useState('');
    const [date, setDate] = useState('');
    const [proofFile, setProofFile] = useState<File | null>(null);
    const [writeupFile, setWriteupFile] = useState<File | null>(null);

    const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
    const cleanBaseUrl = API_BASE_URL.replace('/api', '').replace(/\/$/, '');
    const computedPoints = category ? calcICPoints(category, subType) : 0;
    const subTypeOptions = getSubTypeOptions(category);
    const writeupRequired = ['industrial-visits', 'student-project-guidance'].includes(category);

    useEffect(() => { loadRecords(); }, []);

    const loadRecords = async () => {
        try {
            setLoading(true);
            const data = await facultyAPI.getIndustryCollaboration();
            setRecords(data || []);
        } catch {
            toast({ title: 'Failed to load records', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const resetForm = () => {
        setCategory(''); setSubType(''); setDepartmentGroup(''); setMetadata({});
        setDetails(''); setDate(''); setProofFile(null); setWriteupFile(null);
        setEditingRecord(null);
    };

    const openEdit = (r: any) => {
        setEditingRecord(r);
        setCategory(r.category || '');
        setSubType(r.subType || '');
        setDepartmentGroup(r.departmentGroup || '');
        setMetadata(r.categoryMetadata || {});
        setDetails(r.details || '');
        setDate(r.date ? new Date(r.date).toISOString().split('T')[0] : '');
        setIsDialogOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!category) { toast({ title: 'Select a category', variant: 'destructive' }); return; }
        if (!departmentGroup) { toast({ title: 'Select your department group', variant: 'destructive' }); return; }
        if (!date || !isInPeriod(date)) { toast({ title: 'Date must be within June 2025 – May 2026', variant: 'destructive' }); return; }
        if (!proofFile && !editingRecord) { toast({ title: 'Proof document is required', variant: 'destructive' }); return; }
        if (writeupRequired && !writeupFile && !editingRecord?.writeupDocument) {
            toast({ title: 'One-page write-up is mandatory for this category', variant: 'destructive' }); return;
        }
        const points = calcICPoints(category, subType);
        const formData = new FormData();
        formData.append('category', category);
        formData.append('subType', subType);
        formData.append('departmentGroup', departmentGroup);
        formData.append('details', details);
        formData.append('date', date);
        formData.append('points', String(points));
        formData.append('categoryMetadata', JSON.stringify(metadata));
        if (proofFile) formData.append('proofDocument', proofFile);
        if (writeupFile) formData.append('writeupDocument', writeupFile);

        try {
            if (editingRecord) {
                await facultyAPI.updateIndustryCollaboration(editingRecord._id || editingRecord.id, formData);
                toast({ title: 'Record updated successfully' });
            } else {
                await facultyAPI.createIndustryCollaboration(formData);
                toast({ title: 'Record submitted successfully' });
            }
            await loadRecords();
            setIsDialogOpen(false);
            resetForm();
        } catch (err: any) {
            toast({ title: err.message || 'Failed to save record', variant: 'destructive' });
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this record?')) return;
        try {
            await facultyAPI.deleteIndustryCollaboration(id);
            toast({ title: 'Record deleted', variant: 'destructive' });
            await loadRecords();
        } catch {
            toast({ title: 'Failed to delete', variant: 'destructive' });
        }
    };

    const getStatusBadge = (status: string) => {
        const map: Record<string, any> = {
            pending: { variant: 'secondary', icon: Clock },
            verified: { variant: 'default', icon: CheckCircle },
            rejected: { variant: 'destructive', icon: XCircle },
        };
        const cfg = map[status] || map.pending;
        const Icon = cfg.icon;
        return <Badge variant={cfg.variant} className="flex items-center gap-1"><Icon className="h-3 w-3" />{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>;
    };

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-foreground">Industry Collaboration Awards</h1>
                    <p className="text-muted-foreground">Submit and verify institute–industry collaboration achievements | Period: June 2025 – May 2026</p>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button onClick={() => resetForm()}>
                            <Plus className="mr-2 h-4 w-4" />Add Entry
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2"><Handshake className="h-5 w-5" />{editingRecord ? 'Edit' : 'Add'} Industry Collaboration Entry</DialogTitle>
                            <DialogDescription>Points auto-calculated. Date must be Jun 2025 – May 2026.</DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {/* Category */}
                            <div>
                                <Label>Category *</Label>
                                <Select value={category} onValueChange={v => { setCategory(v); setSubType(''); setMetadata({}); }} required>
                                    <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                                    <SelectContent>
                                        {IC_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Sub-type (if applicable) */}
                            {subTypeOptions.length > 0 && (
                                <div>
                                    <Label>Amount / Duration *</Label>
                                    <Select value={subType} onValueChange={setSubType} required>
                                        <SelectTrigger><SelectValue placeholder="Select tier" /></SelectTrigger>
                                        <SelectContent>
                                            {subTypeOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            {/* Department Group */}
                            <div>
                                <Label>Department Group *</Label>
                                <Select value={departmentGroup} onValueChange={setDepartmentGroup} required>
                                    <SelectTrigger><SelectValue placeholder="Select your department group" /></SelectTrigger>
                                    <SelectContent>
                                        {DEPT_GROUPS.map(g => <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Category-specific fields */}
                            {category && (
                                <div className="border rounded-lg p-4 bg-muted/30 space-y-2">
                                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Category Details</p>
                                    <ICCategoryFields category={category} metadata={metadata} setMetadata={setMetadata} />
                                </div>
                            )}

                            {/* Details / Description */}
                            <div>
                                <Label>Brief Details / Description *</Label>
                                <Textarea value={details} onChange={e => setDetails(e.target.value)} rows={2} required placeholder="Brief description of the activity" />
                            </div>

                            {/* Date */}
                            <div>
                                <Label>Date * (Jun 2025 – May 2026)</Label>
                                <Input type="date" value={date} onChange={e => setDate(e.target.value)} min="2025-06-01" max="2026-05-31" required />
                                {date && !isInPeriod(date) && (
                                    <p className="text-xs text-destructive mt-1">⚠ Date must be within Jun 2025 – May 2026</p>
                                )}
                            </div>

                            {/* Points */}
                            {category && (
                                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded p-3">
                                    <Handshake className="h-5 w-5 text-green-600" />
                                    <div>
                                        <p className="text-sm font-semibold text-green-800">Points for this Entry</p>
                                        <p className="text-2xl font-bold text-green-700">{computedPoints} pts</p>
                                    </div>
                                </div>
                            )}

                            {/* File uploads */}
                            <div className="space-y-3">
                                <div>
                                    <Label>Proof Document * (PDF/JPG/PNG, max 10MB)</Label>
                                    <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setProofFile(e.target.files?.[0] || null)} required={!editingRecord} className="cursor-pointer" />
                                    {editingRecord?.proofDocument && !proofFile && (
                                        <p className="text-xs text-muted-foreground mt-1">Current: {editingRecord.proofDocument.split('/').pop()}</p>
                                    )}
                                </div>
                                <div>
                                    <Label>One-Page Write-up {writeupRequired ? '* (Mandatory)' : '(Optional)'} (PDF, max 10MB)</Label>
                                    <Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => setWriteupFile(e.target.files?.[0] || null)} required={writeupRequired && !editingRecord?.writeupDocument} className="cursor-pointer" />
                                    {editingRecord?.writeupDocument && !writeupFile && (
                                        <p className="text-xs text-muted-foreground mt-1">Current: {editingRecord.writeupDocument.split('/').pop()}</p>
                                    )}
                                </div>
                            </div>

                            <div className="text-xs text-muted-foreground border-t pt-3">
                                Submission requires sign-off by the Faculty and HoD.
                            </div>
                            <Button type="submit" className="w-full">{editingRecord ? 'Update' : 'Submit'} Entry</Button>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            {loading ? (
                <div className="text-center py-8">Loading...</div>
            ) : records.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">No entries yet. Submit your first industry collaboration activity!</div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {records.map((r: any) => (
                        <Card key={r._id || r.id}>
                            <CardHeader>
                                <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                        <CardTitle className="flex items-center gap-2 text-base">
                                            <Handshake className="h-5 w-5 text-primary" />
                                            {getCategoryLabel(r.category)}
                                        </CardTitle>
                                        <CardDescription className="mt-1 flex items-center gap-2 flex-wrap">
                                            <Badge variant="outline" className="text-xs">{r.departmentGroup}</Badge>
                                            {r.points > 0 && <Badge className="text-xs bg-green-100 text-green-800">{r.points} pts</Badge>}
                                        </CardDescription>
                                    </div>
                                    {getStatusBadge(r.status)}
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-2">
                                    <p className="text-sm text-muted-foreground">
                                        Date: <span className="font-medium text-foreground">
                                            {r.date ? new Date(r.date).toLocaleDateString() : 'N/A'}
                                        </span>
                                    </p>
                                    {r.details && <p className="text-sm">{r.details}</p>}
                                    <div className="flex items-center gap-2 flex-wrap pt-1">
                                        {r.proofDocument && (
                                            <>
                                                <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                                                    <a href={`${cleanBaseUrl}${r.proofDocument}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                                                        <Eye className="h-4 w-4" />Proof
                                                    </a>
                                                </Button>
                                                <Button variant="ghost" size="sm" className="h-7 px-2 flex items-center gap-1"
                                                    onClick={() => handleFileDownload(r.proofDocument, `IC_Proof_${r.category}`)}>
                                                    <Download className="h-4 w-4" />Download
                                                </Button>
                                            </>
                                        )}
                                        {r.writeupDocument && (
                                            <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                                                <a href={`${cleanBaseUrl}${r.writeupDocument}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                                                    <FileText className="h-4 w-4" />Write-up
                                                </a>
                                            </Button>
                                        )}
                                    </div>
                                    {r.status === 'pending' && (
                                        <div className="flex gap-2 pt-1">
                                            <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                                                <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button size="sm" variant="outline" onClick={() => handleDelete(r._id || r.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
};

export default FacultyIndustryCollaboration;
