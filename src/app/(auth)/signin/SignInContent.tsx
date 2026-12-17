import SignInForm from './SignInForm'

export default function SignInContent({ redirect }: { redirect: string }) {
  return <SignInForm redirect={redirect} />
}