import {
  ArrowLeft, ArrowRight, BookOpen, Brain, Brush, Camera, Check, CircleCheck, CircleDot, CircleQuestionMark,
  CircleStop, CircleX, Clapperboard, ClipboardCheck, ClipboardList, Download, Droplets, Ear, FaceSlightlySmiling,
  FileDown, FileText, Flame, Folder, FolderOpen, Gauge, HandHelping, Highlighter, Image, ImageMinus, ImagePlus,
  Inbox, Layers, Lightbulb, Link, ListChecks, LoaderCircle, MessageSquare, Mic, MicOff, MousePointerClick,
  Palette, PenLine, Pencil, Printer, RectangleHorizontal, RectangleVertical, RefreshCw, RotateCcw, Save,
  SearchCheck, Shapes, Sparkles, Square, SquareCheckBig, Star, Sticker, ThumbsUp, Trash, TriangleExclamationPoint,
  Undo2, Video, VolumeX, WandSparkles,
} from 'lucide-react';

// Every icon the site uses, by name (names are used in lib/tools.js).
const ICONS = {
  ArrowLeft, ArrowRight, BookOpen, Brain, Brush, Camera, Check, CircleCheck, CircleDot, CircleQuestionMark,
  CircleStop, CircleX, Clapperboard, ClipboardCheck, ClipboardList, Download, Droplets, Ear, FaceSlightlySmiling,
  FileDown, FileText, Flame, Folder, FolderOpen, Gauge, HandHelping, Highlighter, Image, ImageMinus, ImagePlus,
  Inbox, Layers, Lightbulb, Link, ListChecks, LoaderCircle, MessageSquare, Mic, MicOff, MousePointerClick,
  Palette, PenLine, Pencil, Printer, RectangleHorizontal, RectangleVertical, RefreshCw, RotateCcw, Save,
  SearchCheck, Shapes, Sparkles, Square, SquareCheckBig, Star, Sticker, ThumbsUp, Trash, TriangleExclamationPoint,
  Undo2, Video, VolumeX, WandSparkles,
};

export default function Icon({ name, size = 22, className = '', strokeWidth = 2, ...rest }) {
  const C = ICONS[name];
  if (!C) return null;
  return <C size={size} strokeWidth={strokeWidth} className={`shrink-0 ${className}`} aria-hidden="true" {...rest} />;
}
