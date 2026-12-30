type NamedFile = Pick<File, 'name' | 'type'>

// HEIC は種類が空で渡されることがあるので、拡張子でも判定する
export const isImageFile = ({ name, type }: NamedFile): boolean =>
  type.startsWith('image/') || (type === '' && /\.(jpe?g|png|webp|heic|heif)$/i.test(name))

// CSV の種類は環境によって Excel 扱いや空になるので、拡張子で判定する
export const isCsvFile = ({ name, type }: NamedFile): boolean => type === 'text/csv' || /\.csv$/i.test(name)
