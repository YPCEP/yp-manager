import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupTextarea
} from "@/components/ui/input-group";
import { X } from "lucide-react";
import {
  ChangeEvent,
  HTMLInputTypeAttribute,
  KeyboardEvent,
  ReactNode,
  Ref,
  RefObject,
  useEffect,
  useRef,
  useState
} from "react";
import { toast } from "react-toastify";

interface InputSubmitProps {
  target: HTMLInputElement | HTMLTextAreaElement;
}

interface InputProps {
  id?: string; // For things like labels
  testId?: string; // Test id applied to the input or textarea element.
  actionTestId?: string; // Test id applied to the submit button.
  accept?: string;
  actionLabel?: string;
  children?: ReactNode; // Used for icon
  clearable?: boolean;
  defaultValue?: string; // Initial value for uncontrolled inputs.
  editEnabled?: boolean; // Is this editable right now
  editable?: boolean;
  multiline?: boolean;
  onChange?: (event: InputSubmitProps) => void;
  onSubmit?: (event: InputSubmitProps) => void;
  placeholder?: string;
  ref?: RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
  type?: HTMLInputTypeAttribute;
  value?: string;
}

const RichValue = ({ value = "" }: { value?: string }) => {
  const isLink = value.startsWith("http");
  const isEmail = /.+@.+\..+/.test(value);

  return isLink ? (
    <>
      <a
        href={value}
        target="_blank"
        rel="noreferrer"
      >
        <p className="text-accent link">{value}</p>
      </a>
    </>
  ) : isEmail ? (
    <>
      <a href={`mailto:${value}`}>
        <p className="text-accent link">{value}</p>
      </a>
    </>
  ) : (
    <>
      <p>{value}</p>
    </>
  );
};

/**
An input (or textarea) with an optional submit action and clear button.

The component supports two modes, which must not be mixed:

- Controlled: pass `value` (and usually `onChange`). The parent owns the value;
  submitting or clearing never writes to the DOM, it only notifies the parent.
- Uncontrolled: pass `defaultValue` (or nothing). The DOM owns the value; submitting
  notifies the parent and then resets the field to `defaultValue`.

The `ref` may be used to focus the field from outside; it is not needed to read values.
 */
const InputPlus = (props: InputProps) => {
  // Always create the internal ref, because hooks cannot be called conditionally.
  const internalRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const inputRef = props.ref ?? internalRef;

  // A `value` prop switches the component to controlled mode.
  const isControlled = props.value !== undefined;

  // Track whether the input has content, so the clear button reacts to typing.
  // Ref values cannot be read during render, because they do not trigger a re-render.
  const [hasValue, setHasValue] = useState(() => Boolean(props.value ?? props.defaultValue));

  // Stay in sync when a controlled value is updated by the parent.
  useEffect(() => {
    if (props.value !== undefined) {
      setHasValue(props.value.length > 0);
    }
  }, [props.value]);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setHasValue(event.target.value.length > 0);

    props.onChange?.({ target: event.target });
  };

  const resetField = () => {
    // Only uncontrolled inputs are reset; for controlled ones the parent owns the value.
    if (isControlled || !inputRef.current) {
      return;
    }

    inputRef.current.value = props.defaultValue || "";
    setHasValue((props.defaultValue || "").length > 0);
  };

  const submitValue = () => {
    if (!props.onSubmit || !inputRef.current) {
      return;
    }

    if (inputRef.current.value === "") {
      toast.warn("Field cannot be empty");
      return;
    }

    props.onSubmit({ target: inputRef.current });
    resetField();
  };

  const handleSubmit = () => {
    submitValue();
  };

  const handleClear = () => {
    if (!inputRef.current) {
      return;
    }

    inputRef.current.value = "";
    setHasValue(false);

    if (props.onChange) {
      props.onChange({ target: inputRef.current });
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      submitValue();
    }
  };

  return props.editEnabled === false ? (
    <div className="py-2">
      <RichValue value={props.defaultValue?.toString() || props.value?.toString() || ""} />
    </div>
  ) : (
    <>
      <InputGroup className={props.multiline ? "h-auto" : "h-12"}>
        {props.children && <InputGroupAddon>{props.children}</InputGroupAddon>}
        {props.multiline ? (
          <InputGroupTextarea
            id={props.id}
            data-testid={props.testId}
            onChange={handleChange}
            placeholder={props.placeholder}
            ref={inputRef as Ref<HTMLTextAreaElement>}
            value={props.value}
            defaultValue={props.defaultValue}
            onKeyDown={handleKeyDown}
          />
        ) : (
          <InputGroupInput
            id={props.id}
            data-testid={props.testId}
            type={props.type}
            onChange={handleChange}
            placeholder={props.placeholder}
            ref={inputRef as Ref<HTMLInputElement>}
            onSubmit={handleSubmit}
            accept={props.accept}
            value={props.value}
            defaultValue={props.defaultValue}
            onKeyDown={handleKeyDown}
          />
        )}
        {(props.actionLabel || props.editEnabled) && (
          <InputGroupButton
            onClick={handleSubmit}
            variant="default"
            size="sm"
            data-testid={props.actionTestId}
            className="me-2"
          >
            {props.actionLabel || "Save"}
          </InputGroupButton>
        )}
        {props.clearable !== false &&
          props.type != "date" &&
          props.type != "file" &&
          !props.actionLabel &&
          !props.editable &&
          hasValue && (
            <InputGroupButton
              onClick={handleClear}
              variant="invisible"
              className="me-2"
            >
              <X size={24} />
            </InputGroupButton>
          )}
      </InputGroup>
    </>
  );
};

export { InputPlus };
export type { InputSubmitProps };
