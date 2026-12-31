import { ArrowLeft, Ellipsis, Paperclip, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { AppModal } from "../../components/AppModal";
import "./composer.css";

function Attachment({file, remove}: {file: File; remove: () => void}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return <div className="idea-preview">
    {file.type.startsWith("image/") ? <img src={url} alt={file.name} /> :
      file.type.startsWith("video/") ? <video src={url} aria-label={file.name} playsInline controls /> :
      <audio src={url} aria-label={file.name} controls />}
    <button type="button" className="icon-button" aria-label={"移除 " + file.name} onClick={remove}><X size={16}/></button>
  </div>;
}

export function IdeaComposer(props: {
  actor: string;
  back: string;
  busy: boolean;
  onBack: () => void;
  onPublish: () => void;
  content: string;
  onChange: (value: string) => void;
  files: File[];
  onAdd?: (files: File[]) => void;
  onRemove: (index: number) => void;
  more: ReactNode;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  return <AppModal label="发布想法" className="idea-editor" followKeyboard
    closePolicy={props.busy ? "block" : "allow"} onClose={props.onBack} controlledClose>
    <fieldset disabled={props.busy} className="compose-fields">
      <header>
        <button className="icon-button" type="button" aria-label={props.back} onClick={props.onBack}><ArrowLeft size={20}/></button>
        <h2>发布想法</h2>
        <button type="button" className="primary-button" onClick={props.onPublish}
          disabled={!props.content.trim() && !props.files.length}>发布</button>
      </header>
      <div className="idea-writing">
        <textarea aria-label="记录内容" placeholder="这一刻，想和你分享……" value={props.content}
          onChange={event => props.onChange(event.target.value)} />
        {props.files.length > 0 && <div className="idea-previews">
          {props.files.map((file,index) => <Attachment file={file} key={index} remove={() => props.onRemove(index)} />)}
        </div>}
        {expanded && !props.files.length && props.more}
        {props.children}
      </div>
      <footer>
        {props.onAdd && <label className="attachment-picker icon-button" title="添加图片、音频或视频">
          <Paperclip size={19}/>
          <input type="file" multiple accept="image/*,audio/*,video/*" aria-label="添加附件"
            onChange={event => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (files.length) props.onAdd?.(files);
            }} />
        </label>}
        {!props.files.length && <button type="button" className="icon-button" title="更多" aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}><Ellipsis size={20}/></button>}
        <small>{props.actor} · 发布后双方可见</small>
      </footer>
    </fieldset>
  </AppModal>;
}
