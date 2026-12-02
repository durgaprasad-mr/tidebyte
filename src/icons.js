import activity from 'lucide/icons/activity.svg?raw';
import arrowLeft from 'lucide/icons/arrow-left.svg?raw';
import arrowRight from 'lucide/icons/arrow-right.svg?raw';
import book from 'lucide/icons/book-open.svg?raw';
import check from 'lucide/icons/check.svg?raw';
import clipboard from 'lucide/icons/clipboard-list.svg?raw';
import code from 'lucide/icons/code-xml.svg?raw';
import flask from 'lucide/icons/flask-conical.svg?raw';
import lock from 'lucide/icons/lock-keyhole.svg?raw';
import play from 'lucide/icons/play.svg?raw';
import radio from 'lucide/icons/radio.svg?raw';
import settings from 'lucide/icons/settings.svg?raw';
import user from 'lucide/icons/user-round.svg?raw';
import users from 'lucide/icons/users.svg?raw';
import waves from 'lucide/icons/waves.svg?raw';
import x from 'lucide/icons/x.svg?raw';

const icons = { activity, arrowLeft, arrowRight, book, check, clipboard, code, flask, lock, play, radio, settings, user, users, waves, x };
export const icon = (name) => icons[name].replace('<svg', '<svg aria-hidden="true" focusable="false"');
