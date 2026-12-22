import { validate } from './use-case'

const inTx = <T>(run: () => Promise<T>): Promise<T> => run()

export const close = (id: string) => inTx(() => Promise.resolve(validate(id)))
