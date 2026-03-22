import { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, Award, Eye, CheckCircle, XCircle, Clock, FileText, Download, Users } from 'lucide-react';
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

// ─── Category Definitions ───────────────────────────────────────────────────
const CATEGORIES = [
  { value: 'tce-online-courses', label: '1. TCE Online Courses Development' },
  { value: 'industry-supported-course', label: '2. Industry Supported Course (ISC)' },
  { value: 'collaborative-teaching', label: '3. Collaborative Teaching (Min 6 Hrs)' },
  { value: 'student-feedback', label: '4. Student Feedback in Teaching-Learning' },
  { value: 'fast-slow-learners', label: '5. Outcomes – Fast/Slow Learners' },
  { value: 'patents-granted', label: '6. Patents Granted (Utility)' },
  { value: 'patents-published', label: '7. Patents Published (Utility)' },
  { value: 'conference-publications', label: '8. Scopus Indexed Conference Publications' },
  { value: 'book-publication', label: '9. Book Publication (ISBN)' },
  { value: 'book-chapter-editor', label: '10. Book Chapter / Book Editor (ISBN)' },
  { value: 'journal-editor', label: '11. Editor / Associate Editor in Journals' },
  { value: 'rd-funding', label: '12. Funding – R&D Projects' },
  { value: 'non-rd-funding', label: '13. Funding – Non-R&D Projects (Govt./Other)' },
  { value: 'phd-awarded', label: '14. Ph.D. Awarded to Faculty' },
  { value: 'phd-guided', label: '15. Ph.D. Guided by Supervisor' },
  { value: 'international-conference-organized', label: '16. International Conference/Seminar Organized' },
  { value: 'national-conference-organized', label: '17. National Conference/Seminar Organized' },
  { value: 'fdp-workshop', label: '18. FDPs / Workshops / Training Programmes' },
];

// ─── Points Calculation ──────────────────────────────────────────────────────
const calculatePoints = (category: string, subType: string, metadata: any): number => {
  const d = metadata || {};
  switch (category) {
    case 'tce-online-courses':
      return subType === '4-week' ? 10 : subType === '8-week' ? 15 : subType === '12-week' ? 20 : 0;
    case 'industry-supported-course':
      return subType === 'one-credit' ? 4 : subType === 'two-credits' ? 8 : 0;
    case 'collaborative-teaching':
      return subType === 'india' ? 4 : subType === 'abroad' ? 8 : 0;
    case 'student-feedback':
      return subType === 'above-90' ? 10 : subType === '80-90' ? 5 : 0;
    case 'fast-slow-learners': return 5;
    case 'patents-granted': return 10;
    case 'patents-published': return 5;
    case 'conference-publications': return 5;
    case 'book-publication': return 15;
    case 'book-chapter-editor': return 5;
    case 'journal-editor': return 6;
    case 'rd-funding': {
      const amt = parseFloat(d.fundingAmount) || 0;
      if (amt < 5) return 5;
      if (amt < 10) return 10;
      if (amt < 20) return 15;
      if (amt < 50) return 20;
      return 25;
    }
    case 'non-rd-funding': {
      const amt = parseFloat(d.fundingAmount) || 0;
      return amt < 2.5 ? 3 : 5;
    }
    case 'phd-awarded': return 15;
    case 'phd-guided': return 12;
    case 'international-conference-organized': {
      const role = d.organizingRole || '';
      const base = 20;
      if (role === 'coordinator') return base * 0.5;
      if (role === 'lead') return base * 0.3;
      return base * 0.2;
    }
    case 'national-conference-organized': {
      const role = d.organizingRole || '';
      const base = 12;
      if (role === 'coordinator') return base * 0.5;
      if (role === 'lead') return base * 0.3;
      return base * 0.2;
    }
    case 'fdp-workshop':
      return subType === 'upto-5-days' ? 8 : subType === 'more-than-5-days' ? 12 : 0;
    default: return 0;
  }
};

const sharedPoints = (points: number, coClaimants: string): number => {
  const names = coClaimants.split(',').map(s => s.trim()).filter(Boolean);
  const total = 1 + names.length;
  return total > 1 ? parseFloat((points / total).toFixed(2)) : points;
};

const AWARD_START = new Date('2025-06-01');
const AWARD_END = new Date('2026-05-31T23:59:59');

const isInPeriod = (dateStr: string) => {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  return d >= AWARD_START && d <= AWARD_END;
};

const getCategoryLabel = (val: string) => CATEGORIES.find(c => c.value === val)?.label || val;

// ─── Category-Specific Fields ────────────────────────────────────────────────
const CategoryFields = ({ category, metadata, setMetadata, subType, setSubType }: {
  category: string;
  metadata: any;
  setMetadata: (m: any) => void;
  subType: string;
  setSubType: (s: string) => void;
}) => {
  const upd = (key: string, val: any) => setMetadata({ ...metadata, [key]: val });

  switch (category) {
    case 'tce-online-courses':
      return (
        <div className="space-y-3">
          <div>
            <Label>Duration *</Label>
            <Select value={subType} onValueChange={setSubType} required>
              <SelectTrigger><SelectValue placeholder="Select duration" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="4-week">4-Week Course (10 pts)</SelectItem>
                <SelectItem value="8-week">8-Week Course (15 pts)</SelectItem>
                <SelectItem value="12-week">12-Week Course (20 pts)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>New / Rerun *</Label>
            <Select value={metadata.courseType || ''} onValueChange={v => upd('courseType', v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New Course</SelectItem>
                <SelectItem value="rerun">Rerun</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Course Development Faculty Members</Label>
            <Input value={metadata.facultyMembers || ''} onChange={e => upd('facultyMembers', e.target.value)} placeholder="Names of all faculty involved" /></div>
          <div><Label>Details of Offering / No. of Beneficiaries</Label>
            <Input value={metadata.offeringDetails || ''} onChange={e => upd('offeringDetails', e.target.value)} /></div>
        </div>
      );
    case 'industry-supported-course':
      return (
        <div className="space-y-3">
          <div>
            <Label>Credit Type *</Label>
            <Select value={subType} onValueChange={setSubType} required>
              <SelectTrigger><SelectValue placeholder="Select credits" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="one-credit">One Credit (4 pts)</SelectItem>
                <SelectItem value="two-credits">Two Credits (8 pts)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>New / Existing Offering *</Label>
            <Select value={metadata.iscType || ''} onValueChange={v => upd('iscType', v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New Development</SelectItem>
                <SelectItem value="existing">Existing with Industry SME</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Industry Expert Name</Label>
            <Input value={metadata.industryPerson || ''} onChange={e => upd('industryPerson', e.target.value)} /></div>
          <div><Label>Course Offering Details / Beneficiaries</Label>
            <Input value={metadata.offeringDetails || ''} onChange={e => upd('offeringDetails', e.target.value)} /></div>
        </div>
      );
    case 'collaborative-teaching':
      return (
        <div className="space-y-3">
          <div>
            <Label>Collaboration Type *</Label>
            <Select value={subType} onValueChange={setSubType} required>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="india">India – Top 100 NIRF (4 pts)</SelectItem>
                <SelectItem value="abroad">Abroad – Top 500 QS (8 pts)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Professor Name from Higher Institution</Label>
            <Input value={metadata.professorName || ''} onChange={e => upd('professorName', e.target.value)} /></div>
          <div><Label>Institution Details (NIRF/QS Rank)</Label>
            <Input value={metadata.institutionDetails || ''} onChange={e => upd('institutionDetails', e.target.value)} placeholder="Institution name and rank" /></div>
          <div><Label>Course Offering Details / Beneficiaries</Label>
            <Input value={metadata.offeringDetails || ''} onChange={e => upd('offeringDetails', e.target.value)} /></div>
        </div>
      );
    case 'student-feedback':
      return (
        <div className="space-y-3">
          <div>
            <Label>Average Feedback % *</Label>
            <Select value={subType} onValueChange={setSubType} required>
              <SelectTrigger><SelectValue placeholder="Select range" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="above-90">Above 90% (10 pts)</SelectItem>
                <SelectItem value="80-90">80% to 90% (5 pts)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Total No. of Courses</Label>
            <Input type="number" value={metadata.totalCourses || ''} onChange={e => upd('totalCourses', e.target.value)} /></div>
          <div><Label>Average Mark (%)</Label>
            <Input type="number" value={metadata.avgMark || ''} onChange={e => upd('avgMark', e.target.value)} /></div>
        </div>
      );
    case 'fast-slow-learners':
      return (
        <div className="space-y-3">
          <div><Label>Type *</Label>
            <Select value={metadata.learnerType || ''} onValueChange={v => upd('learnerType', v)}>
              <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fast">Fast Learners</SelectItem>
                <SelectItem value="slow">Slow Learners</SelectItem>
              </SelectContent>
            </Select></div>
          <div><Label>Course Name</Label>
            <Input value={metadata.courseName || ''} onChange={e => upd('courseName', e.target.value)} /></div>
          <div><Label>Outcomes Achieved</Label>
            <Textarea value={metadata.outcomes || ''} onChange={e => upd('outcomes', e.target.value)} rows={2} /></div>
        </div>
      );
    case 'patents-granted':
      return (
        <div className="space-y-3">
          <div><Label>Patent Name *</Label>
            <Input value={metadata.patentName || ''} onChange={e => upd('patentName', e.target.value)} required /></div>
          <div>
            <Label>National / International</Label>
            <Select value={metadata.patentScope || ''} onValueChange={v => upd('patentScope', v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="national">National</SelectItem>
                <SelectItem value="international">International</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Date of Application</Label>
              <Input type="date" value={metadata.applicationDate || ''} onChange={e => upd('applicationDate', e.target.value)} /></div>
            <div><Label>Date of Grant</Label>
              <Input type="date" value={metadata.grantDate || ''} onChange={e => upd('grantDate', e.target.value)} /></div>
          </div>
        </div>
      );
    case 'patents-published':
      return (
        <div className="space-y-3">
          <div><Label>Patent Name *</Label>
            <Input value={metadata.patentName || ''} onChange={e => upd('patentName', e.target.value)} required /></div>
          <div>
            <Label>National / International</Label>
            <Select value={metadata.patentScope || ''} onValueChange={v => upd('patentScope', v)}>
              <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="national">National</SelectItem>
                <SelectItem value="international">International</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Date of Application</Label>
              <Input type="date" value={metadata.applicationDate || ''} onChange={e => upd('applicationDate', e.target.value)} /></div>
            <div><Label>Date of Publication</Label>
              <Input type="date" value={metadata.publicationDate || ''} onChange={e => upd('publicationDate', e.target.value)} /></div>
          </div>
        </div>
      );
    case 'conference-publications':
      return (
        <div className="space-y-3">
          <div className="bg-amber-50 border border-amber-200 rounded p-3 text-sm text-amber-800">
            ⚠ Only <strong>published</strong> papers qualify. Max <strong>4 authors</strong> can claim points. Only ACM/IEEE/CSI/Springer or IIT/NIT organized or held outside India conferences.
          </div>
          <div><Label>Author Name &amp; Department</Label>
            <Input value={metadata.authorDept || ''} onChange={e => upd('authorDept', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>No. of Authors *</Label>
              <Input type="number" min="1" max="4" value={metadata.authorCount || ''} onChange={e => upd('authorCount', e.target.value)} /></div>
            <div><Label>Your Position (Author No.) *</Label>
              <Input type="number" min="1" max="4" value={metadata.authorPosition || ''} onChange={e => upd('authorPosition', e.target.value)} /></div>
          </div>
          <div><Label>Conference Name</Label>
            <Input value={metadata.conferenceName || ''} onChange={e => upd('conferenceName', e.target.value)} /></div>
          <div><Label>Title of Paper</Label>
            <Input value={metadata.paperTitle || ''} onChange={e => upd('paperTitle', e.target.value)} /></div>
          <div><Label>Volume No. / Page No. / ISSN / ISBN</Label>
            <Input value={metadata.volumeDetails || ''} onChange={e => upd('volumeDetails', e.target.value)} /></div>
          <div>
            <Label>Indexing</Label>
            <Select value={metadata.indexing || ''} onValueChange={v => upd('indexing', v)}>
              <SelectTrigger><SelectValue placeholder="Select indexing" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="scopus">Scopus Indexed</SelectItem>
                <SelectItem value="non-scopus">Non-Scopus Indexed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Paper Status *</Label>
            <Select value={metadata.paperStatus || ''} onValueChange={v => upd('paperStatus', v)}>
              <SelectTrigger><SelectValue placeholder="Select status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="published">Published</SelectItem>
                <SelectItem value="accepted">Accepted (not eligible)</SelectItem>
                <SelectItem value="presented">Presented (not eligible)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    case 'book-publication':
      return (
        <div className="space-y-3">
          <div><Label>Title of Book *</Label>
            <Input value={metadata.bookTitle || ''} onChange={e => upd('bookTitle', e.target.value)} required /></div>
          <div><Label>Publisher</Label>
            <Input value={metadata.publisher || ''} onChange={e => upd('publisher', e.target.value)} /></div>
          <div><Label>Co-Authors</Label>
            <Input value={metadata.coAuthors || ''} onChange={e => upd('coAuthors', e.target.value)} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Month/Year</Label>
              <Input value={metadata.monthYear || ''} onChange={e => upd('monthYear', e.target.value)} placeholder="e.g. Jan/2025" /></div>
            <div><Label>Edition</Label>
              <Input value={metadata.edition || ''} onChange={e => upd('edition', e.target.value)} /></div>
            <div><Label>Price (₹)</Label>
              <Input type="number" value={metadata.price || ''} onChange={e => upd('price', e.target.value)} /></div>
          </div>
        </div>
      );
    case 'book-chapter-editor':
      return (
        <div className="space-y-3">
          <div><Label>Title of Book *</Label>
            <Input value={metadata.bookTitle || ''} onChange={e => upd('bookTitle', e.target.value)} required /></div>
          <div><Label>Chapter Title</Label>
            <Input value={metadata.chapterTitle || ''} onChange={e => upd('chapterTitle', e.target.value)} /></div>
          <div><Label>Publisher</Label>
            <Input value={metadata.publisher || ''} onChange={e => upd('publisher', e.target.value)} /></div>
          <div><Label>Co-Authors</Label>
            <Input value={metadata.coAuthors || ''} onChange={e => upd('coAuthors', e.target.value)} /></div>
          <div><Label>Month/Year/Edition</Label>
            <Input value={metadata.monthYear || ''} onChange={e => upd('monthYear', e.target.value)} /></div>
        </div>
      );
    case 'journal-editor':
      return (
        <div className="space-y-3">
          <div><Label>Journal Name *</Label>
            <Input value={metadata.journalName || ''} onChange={e => upd('journalName', e.target.value)} required /></div>
          <div>
            <Label>Role *</Label>
            <Select value={metadata.editorRole || ''} onValueChange={v => upd('editorRole', v)}>
              <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="associate-editor">Associate Editor</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>Review Details</Label>
            <Textarea value={metadata.reviewDetails || ''} onChange={e => upd('reviewDetails', e.target.value)} rows={2} /></div>
        </div>
      );
    case 'rd-funding':
      return (
        <div className="space-y-3">
          <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded p-3">
            <input type="checkbox" id="isSeedMoney" checked={metadata.isSeedMoney || false}
              onChange={e => upd('isSeedMoney', e.target.checked)} className="h-4 w-4" />
            <label htmlFor="isSeedMoney" className="text-sm text-red-700 font-medium">
              Is this seed money? (If yes, will be blocked from submission)
            </label>
          </div>
          <div><Label>Name of Investigator (PI / Co-PI) *</Label>
            <Input value={metadata.investigatorName || ''} onChange={e => upd('investigatorName', e.target.value)} required /></div>
          <div><Label>Title of Project *</Label>
            <Input value={metadata.projectTitle || ''} onChange={e => upd('projectTitle', e.target.value)} required /></div>
          <div><Label>Sanctioned/Sponsored Organisation</Label>
            <Input value={metadata.sanctionOrg || ''} onChange={e => upd('sanctionOrg', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Amount Sanctioned (Rs. Lakhs) *</Label>
              <Input type="number" step="0.01" value={metadata.fundingAmount || ''} onChange={e => upd('fundingAmount', e.target.value)} required /></div>
            <div><Label>Date of Sanction *</Label>
              <Input type="date" value={metadata.sanctionDate || ''} onChange={e => upd('sanctionDate', e.target.value)} required /></div>
          </div>
          <div><Label>Period</Label>
            <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} placeholder="e.g. 2 years" /></div>
        </div>
      );
    case 'non-rd-funding':
      return (
        <div className="space-y-3">
          <div><Label>Name of Coordinator/Organizer *</Label>
            <Input value={metadata.coordinatorName || ''} onChange={e => upd('coordinatorName', e.target.value)} required /></div>
          <div><Label>Title of Event/Project *</Label>
            <Input value={metadata.eventTitle || ''} onChange={e => upd('eventTitle', e.target.value)} required /></div>
          <div><Label>Sanctioned/Sponsored Agency</Label>
            <Input value={metadata.sanctionOrg || ''} onChange={e => upd('sanctionOrg', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Amount (Rs. Lakhs) *</Label>
              <Input type="number" step="0.01" value={metadata.fundingAmount || ''} onChange={e => upd('fundingAmount', e.target.value)} required /></div>
            <div><Label>Date of Sanction</Label>
              <Input type="date" value={metadata.sanctionDate || ''} onChange={e => upd('sanctionDate', e.target.value)} /></div>
          </div>
          <div><Label>Period</Label>
            <Input value={metadata.period || ''} onChange={e => upd('period', e.target.value)} /></div>
        </div>
      );
    case 'phd-awarded':
      return (
        <div className="space-y-3">
          <div className="text-sm text-muted-foreground bg-blue-50 border border-blue-200 rounded p-2">
            ℹ Only the Viva-Voce date is considered for this category.
          </div>
          <div><Label>Title of Thesis *</Label>
            <Input value={metadata.thesisTitle || ''} onChange={e => upd('thesisTitle', e.target.value)} required /></div>
          <div><Label>Name of Guide</Label>
            <Input value={metadata.guideName || ''} onChange={e => upd('guideName', e.target.value)} /></div>
          <div><Label>Date of Viva-Voce *</Label>
            <Input type="date" value={metadata.vivaDate || ''} onChange={e => upd('vivaDate', e.target.value)} required /></div>
        </div>
      );
    case 'phd-guided':
      return (
        <div className="space-y-3">
          <div className="text-sm text-muted-foreground bg-blue-50 border border-blue-200 rounded p-2">
            ℹ Only the Viva-Voce date is considered for this category.
          </div>
          <div><Label>Name of Candidate *</Label>
            <Input value={metadata.candidateName || ''} onChange={e => upd('candidateName', e.target.value)} required /></div>
          <div><Label>Title of Thesis *</Label>
            <Input value={metadata.thesisTitle || ''} onChange={e => upd('thesisTitle', e.target.value)} required /></div>
          <div><Label>Date of Viva-Voce *</Label>
            <Input type="date" value={metadata.vivaDate || ''} onChange={e => upd('vivaDate', e.target.value)} required /></div>
        </div>
      );
    case 'international-conference-organized':
    case 'national-conference-organized': {
      const base = category === 'international-conference-organized' ? 20 : 12;
      return (
        <div className="space-y-3">
          <div className="text-sm bg-purple-50 border border-purple-200 rounded p-2 text-purple-800">
            Base: {base} pts | Coordinator/Co-coordinator: 50% each | Lead/Head: 30% each | Member: 20% each
          </div>
          <div><Label>Title of Conference *</Label>
            <Input value={metadata.conferenceTitle || ''} onChange={e => upd('conferenceTitle', e.target.value)} required /></div>
          <div><Label>Name of Organizing Secretary</Label>
            <Input value={metadata.organizingSecretary || ''} onChange={e => upd('organizingSecretary', e.target.value)} /></div>
          <div>
            <Label>Your Role in Organizing Committee *</Label>
            <Select value={metadata.organizingRole || ''} onValueChange={v => upd('organizingRole', v)}>
              <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="coordinator">Coordinator/Co-Coordinator (50%)</SelectItem>
                <SelectItem value="lead">Lead/Head (30%)</SelectItem>
                <SelectItem value="member">Member (20%)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>No. of Persons in Organizing Team</Label>
              <Input type="number" value={metadata.orgTeamCount || ''} onChange={e => upd('orgTeamCount', e.target.value)} /></div>
            <div><Label>No. of Delegates</Label>
              <Input type="number" value={metadata.delegatesCount || ''} onChange={e => upd('delegatesCount', e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>No. of Research Papers</Label>
              <Input type="number" value={metadata.papersCount || ''} onChange={e => upd('papersCount', e.target.value)} /></div>
            <div><Label>Collaboration (if any)</Label>
              <Input value={metadata.collaboration || ''} onChange={e => upd('collaboration', e.target.value)} /></div>
          </div>
        </div>
      );
    }
    case 'fdp-workshop':
      return (
        <div className="space-y-3">
          <div>
            <Label>Duration *</Label>
            <Select value={subType} onValueChange={setSubType} required>
              <SelectTrigger><SelectValue placeholder="Select duration" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="upto-5-days">≤ 5 Days (8 pts)</SelectItem>
                <SelectItem value="more-than-5-days">More than 5 Days (12 pts)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="text-sm bg-amber-50 border border-amber-200 rounded p-2 text-amber-800">
            ⚠ Minimum 20 outside participants required.
          </div>
          <div><Label>Name of Coordinator(s)</Label>
            <Input value={metadata.coordinatorNames || ''} onChange={e => upd('coordinatorNames', e.target.value)} /></div>
          <div><Label>Title of FDP/Workshop/Training</Label>
            <Input value={metadata.fdpTitle || ''} onChange={e => upd('fdpTitle', e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>No. of Persons in Organizing Team</Label>
              <Input type="number" value={metadata.orgTeamCount || ''} onChange={e => upd('orgTeamCount', e.target.value)} /></div>
            <div><Label>No. of Participants</Label>
              <Input type="number" value={metadata.participantCount || ''} onChange={e => upd('participantCount', e.target.value)} /></div>
          </div>
          <div><Label>Date (No. of Days)</Label>
            <Input value={metadata.dateDetails || ''} onChange={e => upd('dateDetails', e.target.value)} placeholder="e.g. 12-16 Jan 2026 (5 days)" /></div>
        </div>
      );
    default:
      return null;
  }
};

// ─── Main Component ──────────────────────────────────────────────────────────
const FacultyAchievements = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<any>(null);

  // Form state
  const [category, setCategory] = useState('');
  const [subType, setSubType] = useState('');
  const [metadata, setMetadata] = useState<any>({});
  const [coClaimants, setCoClaimants] = useState('');
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [issuer, setIssuer] = useState('');
  const [certificateFile, setCertificateFile] = useState<File | null>(null);
  const [supportingDocFile, setSupportingDocFile] = useState<File | null>(null);

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
  const cleanBaseUrl = API_BASE_URL.replace('/api', '').replace(/\/$/, '');

  const computedPoints = category ? sharedPoints(calculatePoints(category, subType, metadata), coClaimants) : 0;

  useEffect(() => { loadRecords(); }, []);

  const loadRecords = async () => {
    try {
      setLoading(true);
      const data = await facultyAPI.getAchievements();
      setRecords(data.map((item: any) => ({
        id: item._id || item.id,
        title: item.title,
        description: item.description,
        category: item.category,
        subType: item.subType,
        points: item.points,
        coClaimants: item.coClaimants,
        categoryMetadata: item.categoryMetadata,
        issuer: item.issuer,
        date: item.date ? new Date(item.date).toISOString().split('T')[0] : '',
        certificate: item.certificate,
        supportingDocument: item.supportingDocument,
        status: item.status || 'pending',
      })));
    } catch {
      toast({ title: 'Failed to load achievements', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setCategory(''); setSubType(''); setMetadata({}); setCoClaimants('');
    setDate(''); setTitle(''); setDescription(''); setIssuer('');
    setCertificateFile(null); setSupportingDocFile(null);
    setEditingRecord(null);
  };

  const openEdit = (a: any) => {
    setEditingRecord(a);
    setCategory(a.category || '');
    setSubType(a.subType || '');
    setMetadata(a.categoryMetadata || {});
    setCoClaimants(a.coClaimants?.join(', ') || '');
    setDate(a.date || '');
    setTitle(a.title || '');
    setDescription(a.description || '');
    setIssuer(a.issuer || '');
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) {
      toast({ title: 'Authentication required', variant: 'destructive' });
      return;
    }
    if (!category) {
      toast({ title: 'Please select a category', variant: 'destructive' });
      return;
    }
    // Date validation
    if (!date || !isInPeriod(date)) {
      toast({ title: 'Date must be within June 2025 – May 2026', variant: 'destructive' });
      return;
    }
    // Certificate mandatory
    if (!certificateFile && !editingRecord) {
      toast({ title: 'Proof document is required', description: 'Please upload the required proof file', variant: 'destructive' });
      return;
    }
    // Conference: check authors <= 4
    if (category === 'conference-publications') {
      if (parseInt(metadata.authorCount) > 4) {
        toast({ title: 'Max 4 authors can claim points for conference publications', variant: 'destructive' });
        return;
      }
      if (metadata.paperStatus !== 'published') {
        toast({ title: 'Only published papers qualify — accepted/presented papers are not eligible', variant: 'destructive' });
        return;
      }
    }
    // R&D: block seed money
    if (category === 'rd-funding' && metadata.isSeedMoney) {
      toast({ title: 'Seed money is not eligible for R&D Funding category', variant: 'destructive' });
      return;
    }

    const rawPoints = calculatePoints(category, subType, metadata);
    const finalPoints = sharedPoints(rawPoints, coClaimants);
    const coList = coClaimants.split(',').map(s => s.trim()).filter(Boolean);

    const achievementData: any = {
      title,
      description,
      category,
      subType,
      issuer,
      date,
      points: finalPoints,
      coClaimants: coList,
      categoryMetadata: JSON.stringify(metadata),
    };
    if (certificateFile) achievementData.certificate = certificateFile;
    if (supportingDocFile) achievementData.supportingDocument = supportingDocFile;

    try {
      if (editingRecord) {
        await facultyAPI.updateAchievement(editingRecord.id, achievementData);
        toast({ title: 'Achievement updated successfully' });
      } else {
        await facultyAPI.createAchievement(achievementData);
        toast({ title: 'Achievement submitted successfully' });
      }
      await loadRecords();
      setIsDialogOpen(false);
      resetForm();
    } catch (error: any) {
      toast({ title: error.message || 'Failed to save achievement', variant: 'destructive' });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this achievement?')) return;
    try {
      await facultyAPI.deleteAchievement(id);
      toast({ title: 'Achievement deleted', variant: 'destructive' });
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
          <h1 className="text-3xl font-bold text-foreground">My Achievements</h1>
          <p className="text-muted-foreground">Award Period: June 2025 – May 2026 | TCE Individual Faculty Achievements</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button onClick={() => resetForm()}>
              <Plus className="mr-2 h-4 w-4" />Add Achievement
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingRecord ? 'Edit' : 'Add New'} Achievement</DialogTitle>
              <DialogDescription>Fill all required fields. Points are auto-calculated. Date must be Jun 2025 – May 2026.</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Category */}
              <div>
                <Label htmlFor="category">Category *</Label>
                <Select value={category} onValueChange={(v) => { setCategory(v); setSubType(''); setMetadata({}); }} required>
                  <SelectTrigger><SelectValue placeholder="Select achievement category" /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {/* Dynamic category-specific fields */}
              {category && (
                <div className="border rounded-lg p-4 bg-muted/30 space-y-2">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Category Details</p>
                  <CategoryFields category={category} metadata={metadata} setMetadata={setMetadata} subType={subType} setSubType={setSubType} />
                </div>
              )}

              {/* Title */}
              <div>
                <Label htmlFor="title">Title / Achievement Name *</Label>
                <Input id="title" value={title} onChange={e => setTitle(e.target.value)} required placeholder="Brief title of the achievement" />
              </div>

              {/* Date and Issuer */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="date">Date * (Jun 2025 – May 2026)</Label>
                  <Input id="date" type="date" value={date} onChange={e => setDate(e.target.value)}
                    min="2025-06-01" max="2026-05-31" required />
                  {date && !isInPeriod(date) && (
                    <p className="text-xs text-destructive mt-1">⚠ Date must be within Jun 2025 – May 2026</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="issuer">Issuer / Organization</Label>
                  <Input id="issuer" value={issuer} onChange={e => setIssuer(e.target.value)} placeholder="Issuing body" />
                </div>
              </div>

              {/* Description */}
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" value={description} onChange={e => setDescription(e.target.value)} rows={2} placeholder="Brief description" />
              </div>

              {/* Co-claimants */}
              <div>
                <Label htmlFor="coClaimants" className="flex items-center gap-1">
                  <Users className="h-3 w-3" /> Co-Claimants (other TCE faculty)
                </Label>
                <Input id="coClaimants" value={coClaimants} onChange={e => setCoClaimants(e.target.value)}
                  placeholder="Comma-separated names, e.g. Dr. A, Dr. B" />
                <p className="text-xs text-muted-foreground mt-1">Points are divided equally among all claimants (you + co-claimants)</p>
              </div>

              {/* Points display */}
              {category && (
                <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded p-3">
                  <Award className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="text-sm font-semibold text-green-800">Your Points for this Achievement</p>
                    <p className="text-2xl font-bold text-green-700">{computedPoints} pts</p>
                    {coClaimants.split(',').filter(s => s.trim()).length > 0 && (
                      <p className="text-xs text-green-600">
                        ({calculatePoints(category, subType, metadata)} ÷ {1 + coClaimants.split(',').filter(s => s.trim()).length} claimants)
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Proof uploads */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="certificate">Proof Document * (PDF/JPG/PNG, max 10MB)</Label>
                  <Input id="certificate" name="certificate" type="file" accept=".pdf,.jpg,.jpeg,.png"
                    onChange={e => setCertificateFile(e.target.files?.[0] || null)}
                    required={!editingRecord} className="cursor-pointer" />
                  {editingRecord?.certificate && !certificateFile && (
                    <p className="text-xs text-muted-foreground mt-1">Current: {editingRecord.certificate.split('/').pop()}</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="supportingDocument">Supporting Document (Optional)</Label>
                  <Input id="supportingDocument" name="supportingDocument" type="file" accept=".pdf,.jpg,.jpeg,.png"
                    onChange={e => setSupportingDocFile(e.target.files?.[0] || null)} className="cursor-pointer" />
                </div>
              </div>

              {/* Signature note */}
              <div className="text-xs text-muted-foreground border-t pt-3">
                By submitting, you confirm all information is accurate. This will be signed off by you and your HoD.
              </div>

              <Button type="submit" className="w-full">{editingRecord ? 'Update' : 'Submit'} Achievement</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {loading ? (
        <div className="text-center py-8">Loading...</div>
      ) : records.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">No achievements found. Add your first achievement!</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {records.map((achievement) => (
            <Card key={achievement.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Award className="h-5 w-5 text-primary" />
                      {achievement.title}
                    </CardTitle>
                    <CardDescription className="mt-1 flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-xs">{getCategoryLabel(achievement.category)}</Badge>
                      {achievement.points > 0 && (
                        <Badge className="text-xs bg-green-100 text-green-800">{achievement.points} pts</Badge>
                      )}
                      {achievement.issuer && <span>• {achievement.issuer}</span>}
                    </CardDescription>
                  </div>
                  {getStatusBadge(achievement.status)}
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Date: <span className="font-medium text-foreground">
                      {achievement.date ? new Date(achievement.date).toLocaleDateString() : 'N/A'}
                    </span>
                  </p>
                  {achievement.coClaimants?.length > 0 && (
                    <p className="text-sm text-muted-foreground">
                      Co-Claimants: <span className="font-medium">{achievement.coClaimants.join(', ')}</span>
                    </p>
                  )}
                  {achievement.description && <p className="text-sm">{achievement.description}</p>}
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {achievement.certificate && (
                      <>
                        <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                          <a href={`${cleanBaseUrl}${achievement.certificate}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                            <Eye className="h-4 w-4" />Proof
                          </a>
                        </Button>
                        <Button variant="ghost" size="sm" className="h-7 px-2 flex items-center gap-1"
                          onClick={() => handleFileDownload(achievement.certificate, `Achievement_${achievement.title.replace(/\s+/g, '_')}`)}>
                          <Download className="h-4 w-4" />Download
                        </Button>
                      </>
                    )}
                    {achievement.supportingDocument && (
                      <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                        <a href={`${cleanBaseUrl}${achievement.supportingDocument}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                          <FileText className="h-4 w-4" />Supporting Doc
                        </a>
                      </Button>
                    )}
                  </div>
                  {achievement.status === 'pending' && (
                    <div className="flex gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={() => openEdit(achievement)}>
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDelete(achievement.id)}>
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

export default FacultyAchievements;
