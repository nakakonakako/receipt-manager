import React, { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { formatSearchTagsForInput, parseCommaSeparatedTags } from '../utils/searchTags'

interface SearchTagsInputProps {
  tags: string[]
  onChange: (tags: string[]) => void
  'aria-label': string
}

/** 検索タグの入力欄。区切りの「,」を打った直後に消えないよう、入力中の文字をそのまま表示する */
export const SearchTagsInput: React.FC<SearchTagsInputProps> = ({ tags, onChange, ...props }) => {
  const [text, setText] = useState(() => formatSearchTagsForInput(tags))
  // 行の削除などで中身が入れ替わったら、渡されたタグを表示する
  const isSame = parseCommaSeparatedTags(text).join('\n') === tags.join('\n')

  return (
    <Input
      value={isSame ? text : formatSearchTagsForInput(tags)}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseCommaSeparatedTags(e.target.value))
      }}
      placeholder="検索タグ（例: ねぎ, 青ねぎ）"
      className="w-full"
      {...props}
    />
  )
}
